import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import { after, describe, it } from "node:test";
import { hasDatabase, prepareTestEnv } from "./helpers/env.ts";

prepareTestEnv();

const { prisma } = await import("../src/lib/db.ts");
const {
  IntegrationActionError,
  listIntegrationSettings,
  serializeChannelConfig,
  setChannelEnabled,
  testChannelIntegration,
} = await import("../src/lib/integrations/actions.ts");
const { getFonnteQuota } = await import("../src/lib/dispatch/quota.ts");
const { sealIntegrationSecret } = await import("../src/lib/security/secrets.ts");

const createdWorkspaces: string[] = [];
const createdUsers: string[] = [];

async function makeWorkspace() {
  const workspace = await prisma.workspace.create({
    data: { name: "Integration Test", slug: `test-integration-${randomUUID()}` },
  });
  createdWorkspaces.push(workspace.id);
  return workspace.id;
}

async function makeUser() {
  const user = await prisma.user.create({
    data: {
      email: `integration-${randomUUID()}@example.test`,
      name: "Integration Actor",
      passwordHash: "not-a-real-hash",
    },
  });
  createdUsers.push(user.id);
  return user.id;
}

async function upsertChannel(
  workspaceId: string,
  providerKey: "gmail-smtp" | "fonnte",
  options: { secret?: string; webhookSecret?: string; enabled?: boolean; publicConfig?: { [key: string]: string | number | boolean } } = {}
) {
  const publicConfig =
    options.publicConfig ??
    (providerKey === "gmail-smtp"
      ? { port: 465, senderName: "Aurenco", senderAddress: "sender@example.com" }
      : {});
  const encryptedSecrets = sealIntegrationSecret(
    options.secret ?? (providerKey === "gmail-smtp" ? "abcdefghijklmnop" : "fonnte-token-123"),
    workspaceId,
    providerKey
  );
  const webhookSecretEncrypted = options.webhookSecret
    ? sealIntegrationSecret(options.webhookSecret, workspaceId, `${providerKey}:webhook`)
    : null;
  return prisma.channelConfig.upsert({
    where: { workspaceId_providerKey: { workspaceId, providerKey } },
    create: {
      workspaceId,
      providerKey,
      publicConfig,
      encryptedSecrets,
      webhookSecretEncrypted,
      enabled: options.enabled ?? false,
      isDefault: options.enabled ?? false,
    },
    update: {
      publicConfig,
      encryptedSecrets,
      webhookSecretEncrypted,
      enabled: options.enabled ?? false,
      isDefault: options.enabled ?? false,
    },
  });
}

async function startFonnteMock(
  responder: () => { status: number; body: unknown }
) {
  const state = {
    hits: 0,
    auth: [] as Array<string | null>,
    body: [] as string[],
  };
  const server: Server = createServer((req, res) => {
    state.hits += 1;
    state.auth.push(req.headers.authorization ?? null);
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString("utf8");
    });
    req.on("end", () => {
      state.body.push(body);
      const reply = responder();
      res.writeHead(reply.status, { "content-type": "application/json" });
      res.end(JSON.stringify(reply.body));
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No port");
  return {
    state,
    url: `http://127.0.0.1:${address.port}/send`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe("Integration settings and actions", { skip: !hasDatabase() }, () => {
  after(async () => {
    for (const workspaceId of createdWorkspaces) {
      await prisma.workspace.deleteMany({ where: { id: workspaceId } }).catch(() => {});
    }
    for (const userId of createdUsers) {
      await prisma.user.deleteMany({ where: { id: userId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("mengembalikan pengaturan tanpa pernah membocorkan secret, ciphertext, atau webhook secret", async () => {
    const workspaceId = await makeWorkspace();
    const token = "fonnte-super-secret-token-xyz";
    const webhookSecret = "webhook-super-secret-123456";
    const gmailPassword = "abcdefghijklmnop";
    const [gmailRow, fonnteRow] = await Promise.all([
      upsertChannel(workspaceId, "gmail-smtp", { secret: gmailPassword }),
      upsertChannel(workspaceId, "fonnte", { secret: token, webhookSecret }),
    ]);
    const settings = await listIntegrationSettings(workspaceId);
    const serialized = JSON.stringify(settings);
    for (const forbidden of [
      token,
      webhookSecret,
      gmailPassword,
      gmailRow.encryptedSecrets,
      fonnteRow.encryptedSecrets,
      fonnteRow.webhookSecretEncrypted!,
      "encryptedSecrets",
      "webhookSecretEncrypted",
    ]) {
      assert.equal(serialized.includes(forbidden), false, `payload leaked ${forbidden.slice(0, 12)}`);
    }
    assert.equal(settings.webhooks.fonnte, `/api/webhooks/fonnte/${workspaceId}`);
    const gmail = settings.channels.find((item) => item.providerKey === "gmail-smtp");
    assert.equal(gmail?.secretConfigured, true);
    assert.equal(gmail?.webhookSecretConfigured, false);
    const fonnte = settings.channels.find((item) => item.providerKey === "fonnte");
    assert.equal(fonnte?.secretConfigured, true);
    assert.equal(fonnte?.webhookSecretConfigured, true);
    assert.deepEqual(settings.providers.channels.fonnte.label, "Fonnte");
    assert.equal(settings.quotas.fonnte.limit, 1000);
    assert.equal(settings.quotas.fonnte.remaining, 1000);

    const serializedSingle = serializeChannelConfig(fonnteRow);
    assert.equal("encryptedSecrets" in serializedSingle, false);
    assert.equal("webhookSecretEncrypted" in serializedSingle, false);
    assert.equal(serializedSingle.secretConfigured, true);
    assert.equal(serializedSingle.webhookSecretConfigured, true);
  });

  it("mengaktifkan/menonaktifkan channel hanya dengan kredensial tersimpan dan mencatat audit", async () => {
    const workspaceId = await makeWorkspace();
    const actor = await makeUser();

    await assert.rejects(
      setChannelEnabled({ workspaceId, actorUserId: actor, providerKey: "fonnte", enabled: true }),
      (error: unknown) => error instanceof IntegrationActionError && error.status === 422
    );

    const config = await prisma.channelConfig.create({
      data: {
        workspaceId,
        providerKey: "fonnte",
        publicConfig: {},
        encryptedSecrets: "",
      },
    });
    await assert.rejects(
      setChannelEnabled({ workspaceId, actorUserId: actor, providerKey: "fonnte", enabled: true }),
      (error: unknown) => error instanceof IntegrationActionError && error.status === 422
    );
    assert.equal(config.enabled, false);

    await prisma.channelConfig.update({
      where: { workspaceId_providerKey: { workspaceId, providerKey: "fonnte" } },
      data: { encryptedSecrets: sealIntegrationSecret("fonnte-token-123", workspaceId, "fonnte") },
    });
    const enabled = await setChannelEnabled({
      workspaceId,
      actorUserId: actor,
      providerKey: "fonnte",
      enabled: true,
    });
    assert.equal(enabled.enabled, true);
    assert.equal(enabled.isDefault, true);
    assert.ok(
      await prisma.auditLog.findFirst({
        where: { workspaceId, action: "integration.enabled", actorUserId: actor, entityId: "fonnte" },
      })
    );

    const disabled = await setChannelEnabled({
      workspaceId,
      actorUserId: actor,
      providerKey: "fonnte",
      enabled: false,
    });
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.isDefault, false);
    assert.ok(
      await prisma.auditLog.findFirst({
        where: { workspaceId, action: "integration.disabled", actorUserId: actor, entityId: "fonnte" },
      })
    );
  });

  it("mencatat kegagalan tes Gmail sebagai lastError dan audit tanpa membuat channel aktif", async () => {
    const workspaceId = await makeWorkspace();
    const actor = await makeUser();
    await upsertChannel(workspaceId, "gmail-smtp", { enabled: true });
    await assert.rejects(
      testChannelIntegration({
        workspaceId,
        actorUserId: actor,
        providerKey: "gmail-smtp",
        target: "bukan-email",
      }),
      (error: unknown) => error instanceof IntegrationActionError && error.status === 422
    );
    const saved = await prisma.channelConfig.findUniqueOrThrow({
      where: { workspaceId_providerKey: { workspaceId, providerKey: "gmail-smtp" } },
    });
    assert.equal(saved.lastTestStatus, "failed");
    assert.ok(saved.lastTestedAt);
    assert.match(saved.lastError ?? "", /tidak valid/i);
    assert.equal(saved.lastError?.includes("abcdefghijklmnop"), false);
    assert.ok(
      await prisma.auditLog.findFirst({
        where: { workspaceId, action: "integration.test_failed", actorUserId: actor, entityId: "gmail-smtp" },
      })
    );
  });

  it("menguji Fonnte: sukses memakai kuota, penolakan melepas, ambigu mempertahankan, kuota habis ditolak", async () => {
    const previousUrl = process.env.FONNTE_API_URL;
    const token = "fonnte-test-secret-token";
    let reply: { status: number; body: unknown } = {
      status: 200,
      body: { status: true, id: "fn-test-1" },
    };
    const mock = await startFonnteMock(() => reply);
    process.env.FONNTE_API_URL = mock.url;
    try {
      const workspaceId = await makeWorkspace();
      const actor = await makeUser();
      await upsertChannel(workspaceId, "fonnte", { secret: token });
      const period = (await getFonnteQuota(prisma, workspaceId)).period;

      // Accepted test message counts once and normalizes the phone number.
      const ok = await testChannelIntegration({
        workspaceId,
        actorUserId: actor,
        providerKey: "fonnte",
        target: "0812-3456-7890",
      });
      assert.equal(ok.ok, true);
      assert.match(ok.message, /fn-test-1/);
      assert.equal(JSON.stringify(ok).includes(token), false);
      assert.equal(mock.state.hits, 1);
      assert.equal(mock.state.auth[0], token);
      assert.match(mock.state.body[0] ?? "", /target=6281234567890/);
      assert.equal((await getFonnteQuota(prisma, workspaceId)).used, 1);
      assert.equal(
        await prisma.channelUsage.findUniqueOrThrow({
          where: { workspaceId_providerKey_period: { workspaceId, providerKey: "fonnte", period } },
        }).then((row) => row.used),
        1
      );
      const tested = await prisma.channelConfig.findUniqueOrThrow({
        where: { workspaceId_providerKey: { workspaceId, providerKey: "fonnte" } },
      });
      assert.equal(tested.lastTestStatus, "ok");
      assert.equal(tested.lastError, null);
      assert.ok(
        await prisma.auditLog.findFirst({
          where: { workspaceId, action: "integration.test_passed", actorUserId: actor, entityId: "fonnte" },
        })
      );

      // Explicit rejection releases the reservation and never leaks the token in errors/audit.
      reply = { status: 400, body: { status: false, reason: `invalid target ${token}` } };
      await assert.rejects(
        testChannelIntegration({
          workspaceId,
          actorUserId: actor,
          providerKey: "fonnte",
          target: "081234567890",
        }),
        (error: unknown) => {
          return (
            error instanceof IntegrationActionError &&
            error.status === 502 &&
            error.message.includes("[REDACTED]") &&
            !error.message.includes(token)
          );
        }
      );
      assert.equal((await getFonnteQuota(prisma, workspaceId)).used, 1);
      const rejectedConfig = await prisma.channelConfig.findUniqueOrThrow({
        where: { workspaceId_providerKey: { workspaceId, providerKey: "fonnte" } },
      });
      assert.equal(rejectedConfig.lastTestStatus, "failed");
      assert.match(rejectedConfig.lastError ?? "", /invalid target/);
      assert.equal(rejectedConfig.lastError?.includes(token), false);
      const rejectedAudit = await prisma.auditLog.findFirstOrThrow({
        where: { workspaceId, action: "integration.test_failed", actorUserId: actor, entityId: "fonnte" },
        orderBy: { createdAt: "desc" },
      });
      assert.equal(JSON.stringify(rejectedAudit.metadata).includes(token), false);
      assert.equal((rejectedAudit.metadata as { quotaReleased: boolean }).quotaReleased, true);

      // Ambiguous outcome keeps the reserved quota conservatively.
      reply = { status: 500, body: { status: true } };
      await assert.rejects(
        testChannelIntegration({
          workspaceId,
          actorUserId: actor,
          providerKey: "fonnte",
          target: "081234567890",
        }),
        (error: unknown) =>
          error instanceof IntegrationActionError &&
          error.status === 502 &&
          /ambigu/i.test(error.message)
      );
      assert.equal((await getFonnteQuota(prisma, workspaceId)).used, 2);
      const ambiguousAudit = await prisma.auditLog.findFirstOrThrow({
        where: { workspaceId, action: "integration.test_failed", actorUserId: actor, entityId: "fonnte" },
        orderBy: { createdAt: "desc" },
      });
      assert.equal((ambiguousAudit.metadata as { ambiguous: boolean }).ambiguous, true);
      assert.equal((ambiguousAudit.metadata as { quotaReleased: boolean }).quotaReleased, false);

      // Missing/invalid target fails before hitting the provider or reserving quota.
      const hitsBefore = mock.state.hits;
      await assert.rejects(
        testChannelIntegration({
          workspaceId,
          actorUserId: actor,
          providerKey: "fonnte",
          target: "",
        }),
        (error: unknown) => error instanceof IntegrationActionError && error.status === 422
      );
      assert.equal(mock.state.hits, hitsBefore);
      assert.equal((await getFonnteQuota(prisma, workspaceId)).used, 2);

      // Exhausted quota is rejected before contacting the provider.
      await prisma.channelUsage.update({
        where: { workspaceId_providerKey_period: { workspaceId, providerKey: "fonnte", period } },
        data: { used: 1000 },
      });
      await assert.rejects(
        testChannelIntegration({
          workspaceId,
          actorUserId: actor,
          providerKey: "fonnte",
          target: "081234567890",
        }),
        (error: unknown) => error instanceof IntegrationActionError && error.status === 429
      );
      assert.equal(mock.state.hits, hitsBefore);
      assert.equal((await getFonnteQuota(prisma, workspaceId)).remaining, 0);
      const fullConfig = await prisma.channelConfig.findUniqueOrThrow({
        where: { workspaceId_providerKey: { workspaceId, providerKey: "fonnte" } },
      });
      assert.match(fullConfig.lastError ?? "", /Kuota bulanan Fonnte/);
      assert.equal(fullConfig.lastError?.includes(token), false);
    } finally {
      if (previousUrl === undefined) delete process.env.FONNTE_API_URL;
      else process.env.FONNTE_API_URL = previousUrl;
      await mock.close();
    }
  });

  it("menolak pengujian saat konfigurasi belum tersimpan", async () => {
    const workspaceId = await makeWorkspace();
    const actor = await makeUser();
    await assert.rejects(
      testChannelIntegration({
        workspaceId,
        actorUserId: actor,
        providerKey: "fonnte",
        target: "081234567890",
      }),
      (error: unknown) => error instanceof IntegrationActionError && error.status === 422
    );
  });
});
