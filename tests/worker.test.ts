import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import { after, before, describe, it } from "node:test";
import { hasDatabase, prepareTestEnv } from "./helpers/env.ts";

prepareTestEnv();

const { prisma } = await import("../src/lib/db.ts");
const { enqueueDraftSend, retryFailedJob } = await import("../src/lib/dispatch/jobs.ts");
const { processDueJobs, classifySmtpError, recoverExpiredLeases } = await import(
  "../src/lib/dispatch/worker.ts"
);
const { SmtpError } = await import("../src/lib/integrations/gmail-smtp.ts");
const { sealIntegrationSecret } = await import("../src/lib/security/secrets.ts");
const { CatalogError } = await import("../src/lib/dealing/errors.ts");

const createdWorkspaces: string[] = [];
const createdUsers: string[] = [];

async function makeWorkspace(overrides: Partial<{
  pacingPerHour: number;
  quietHoursStart: number;
  quietHoursEnd: number;
}> = {}) {
  const workspace = await prisma.workspace.create({
    data: {
      name: "Worker Test",
      slug: `test-worker-${randomUUID()}`,
      quietHoursStart: overrides.quietHoursStart ?? 0,
      quietHoursEnd: overrides.quietHoursEnd ?? 0,
      pacingPerHour: overrides.pacingPerHour ?? 50,
    },
  });
  createdWorkspaces.push(workspace.id);
  return workspace.id;
}

async function makeUser() {
  const user = await prisma.user.create({
    data: {
      email: `worker-${randomUUID()}@example.test`,
      name: "Worker Actor",
      passwordHash: "not-a-real-hash",
    },
  });
  createdUsers.push(user.id);
  return user.id;
}

async function makeApprovedDraft(workspaceId: string, options: {
  channel?: string;
  contact?: string;
  body?: string;
  optedOut?: boolean;
} = {}) {
  const lead = await prisma.lead.create({
    data: {
      workspaceId,
      name: "Lead Worker",
      contact: options.contact ?? "081234567890",
      channel: options.channel ?? "mock",
      optedOut: options.optedOut ?? false,
      optedOutAt: options.optedOut ? new Date() : null,
    },
  });
  const draft = await prisma.outboundDraft.create({
    data: {
      leadId: lead.id,
      body: options.body ?? "Halo dari pengujian worker",
      aiBody: options.body ?? "Halo dari pengujian worker",
      stage: "close",
      status: "approved",
      approvedAt: new Date(),
      auditorPassed: true,
    },
  });
  return { lead, draft };
}

async function enqueue(
  workspaceId: string,
  draftId: string,
  actorUserId = `actor-${randomUUID()}`
) {
  return prisma.$transaction((tx) =>
    enqueueDraftSend(tx, { workspaceId, draftId, actorUserId })
  );
}

async function scheduleWorkspaceJobs(workspaceId: string, when: Date) {
  await prisma.outboundJob.updateMany({
    where: { workspaceId },
    data: { nextAttemptAt: when },
  });
}

async function enableFonnte(workspaceId: string, token = "fonnte-token-worker") {
  await prisma.channelConfig.create({
    data: {
      workspaceId,
      providerKey: "fonnte",
      publicConfig: {},
      encryptedSecrets: sealIntegrationSecret(token, workspaceId, "fonnte"),
      enabled: true,
      isDefault: true,
    },
  });
}

async function startFonnteMock(responder: () => { status: number; body: unknown }) {
  const state = { hits: 0, auth: [] as Array<string | null> };
  const server: Server = createServer((req, res) => {
    state.hits += 1;
    state.auth.push(req.headers.authorization ?? null);
    req.resume();
    req.on("end", () => {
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

describe("SMTP error classification", () => {
  it("classifies retryable, permanent, ambiguous and sanitized errors", () => {
    const secret = "supersecretpass12";
    const ambiguous = classifySmtpError(new SmtpError("data", `connection reset ${secret}`), secret);
    assert.equal(ambiguous.kind, "ambiguous");
    if (ambiguous.kind === "ambiguous") {
      assert.equal(ambiguous.error.includes(secret), false);
    }
    const connection = classifySmtpError(new SmtpError("connection", "timeout"), secret);
    assert.equal(connection.kind, "rejected");
    if (connection.kind === "rejected") assert.equal(connection.retryable, true);
    const temp = classifySmtpError(new SmtpError("rcpt_to", "mailbox busy", 450), secret);
    assert.equal(temp.kind, "rejected");
    if (temp.kind === "rejected") assert.equal(temp.retryable, true);
    const auth = classifySmtpError(new SmtpError("auth", `535 bad password ${secret}`, 535), secret);
    assert.equal(auth.kind, "rejected");
    if (auth.kind === "rejected") {
      assert.equal(auth.retryable, false);
      assert.equal(auth.error.includes(secret), false);
    }
    const dataRejected = classifySmtpError(new SmtpError("data_response", "554 rejected", 554), secret);
    assert.equal(dataRejected.kind, "rejected");
    if (dataRejected.kind === "rejected") assert.equal(dataRejected.retryable, false);
  });
});

describe("Dispatch queue worker", { skip: !hasDatabase() }, () => {
  before(() => {
    assert.ok(prisma);
  });

  after(async () => {
    for (const workspaceId of createdWorkspaces) {
      await prisma.workspace.deleteMany({ where: { id: workspaceId } }).catch(() => {});
    }
    for (const userId of createdUsers) {
      await prisma.user.deleteMany({ where: { id: userId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("enqueues idempotently and delivers once to the mock provider", async () => {
    const workspaceId = await makeWorkspace();
    const { draft } = await makeApprovedDraft(workspaceId);
    const actor = `actor-${randomUUID()}`;
    const first = await enqueue(workspaceId, draft.id, actor);
    const second = await enqueue(workspaceId, draft.id, actor);
    assert.equal(first.reused, false);
    assert.equal(first.channelProvider, "mock");
    assert.equal(second.reused, true);
    assert.equal(second.jobId, first.jobId);
    assert.equal(await prisma.outboundJob.count({ where: { draftId: draft.id } }), 1);
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "outbound.enqueued" } }),
      1
    );

    const now = new Date();
    await scheduleWorkspaceJobs(workspaceId, now);
    const result = await processDueJobs({ limit: 5, now });
    const mine = result.results.filter((item) => item.jobId === first.jobId);
    assert.deepEqual(mine.map((item) => item.outcome), ["sent"]);

    const job = await prisma.outboundJob.findUniqueOrThrow({ where: { id: first.jobId } });
    assert.equal(job.status, "sent");
    assert.ok(job.providerMessageId);
    assert.ok(job.sentAt);
    const savedDraft = await prisma.outboundDraft.findUniqueOrThrow({ where: { id: draft.id } });
    assert.equal(savedDraft.status, "sent");
    assert.ok(savedDraft.sentAt);
    const outboundMessage = await prisma.conversationMessage.findFirst({
      where: { leadId: draft.leadId, direction: "outbound" },
    });
    assert.equal(outboundMessage?.body, draft.body);
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "outbound.sent" } }),
      1
    );

    // A second worker pass must not send the job again.
    const again = await processDueJobs({ limit: 5, now });
    assert.equal(again.results.some((item) => item.jobId === first.jobId), false);
    assert.equal(
      await prisma.conversationMessage.count({ where: { leadId: draft.leadId, direction: "outbound" } }),
      1
    );
  });

  it("enforces hourly pacing per workspace and resumes after the window", async () => {
    const workspaceId = await makeWorkspace({ pacingPerHour: 1 });
    const first = await makeApprovedDraft(workspaceId, { body: "Pesan pertama" });
    const second = await makeApprovedDraft(workspaceId, { body: "Pesan kedua" });
    await enqueue(workspaceId, first.draft.id);
    await enqueue(workspaceId, second.draft.id);
    const t0 = new Date("2026-09-01T02:00:00.000Z");
    await scheduleWorkspaceJobs(workspaceId, t0);

    const firstRun = await processDueJobs({ limit: 5, now: t0 });
    const mine = firstRun.results.filter((item) =>
      [first.draft.id, second.draft.id].includes(
        (item.jobId && firstRun.results.length >= 0 ? item.jobId : "") // job ids resolved below
      )
    );
    void mine;
    const jobs = await prisma.outboundJob.findMany({ where: { workspaceId } });
    assert.equal(jobs.length, 2);
    assert.equal(jobs.filter((job) => job.status === "sent").length, 1);
    const paused = jobs.find((job) => job.status === "queued");
    assert.ok(paused);
    assert.match(paused.lastError ?? "", /Menunggu pacing 1 pesan\/jam/);
    assert.equal(paused.nextAttemptAt.toISOString(), new Date(t0.getTime() + 60 * 60 * 1000).toISOString());

    const beforeWindow = await processDueJobs({ limit: 5, now: new Date(t0.getTime() + 59 * 60 * 1000) });
    assert.equal(beforeWindow.results.length, 0);
    assert.equal(
      await prisma.outboundJob.count({ where: { workspaceId, status: "sent" } }),
      1
    );

    const afterWindow = await processDueJobs({ limit: 5, now: new Date(t0.getTime() + 61 * 60 * 1000) });
    assert.equal(
      await prisma.outboundJob.count({ where: { workspaceId, status: "sent" } }),
      2
    );
    assert.equal(
      await prisma.outboundJob.count({ where: { workspaceId, status: "queued" } }),
      0
    );
    assert.ok(afterWindow.results.some((item) => item.outcome === "sent"));
  });

  it("pauses queued messages during quiet hours and sends after quiet hours end", async () => {
    const workspaceId = await makeWorkspace({ quietHoursStart: 21, quietHoursEnd: 8 });
    const { draft } = await makeApprovedDraft(workspaceId);
    const { jobId } = await enqueue(workspaceId, draft.id);
    const quiet = new Date("2026-08-31T15:00:00.000Z"); // 22:00 Asia/Jakarta
    await scheduleWorkspaceJobs(workspaceId, quiet);

    const pausedRun = await processDueJobs({ limit: 5, now: quiet });
    assert.equal(
      pausedRun.results.find((item) => item.jobId === jobId)?.outcome,
      "paused_quiet_hours"
    );
    const paused = await prisma.outboundJob.findUniqueOrThrow({ where: { id: jobId } });
    assert.equal(paused.status, "paused_quiet_hours");
    assert.equal(paused.nextAttemptAt.toISOString(), "2026-09-01T01:00:00.000Z");
    assert.equal((await prisma.outboundDraft.findUniqueOrThrow({ where: { id: draft.id } })).status, "approved");

    const tooEarly = await processDueJobs({ limit: 5, now: new Date("2026-08-31T15:10:00.000Z") });
    assert.equal(tooEarly.results.length, 0);

    const morning = new Date("2026-09-01T01:00:00.000Z"); // 08:00 Asia/Jakarta
    const sentRun = await processDueJobs({ limit: 5, now: morning });
    assert.equal(sentRun.results.find((item) => item.jobId === jobId)?.outcome, "sent");
    const sent = await prisma.outboundJob.findUniqueOrThrow({ where: { id: jobId } });
    assert.equal(sent.status, "sent");
    assert.equal(sent.sentAt?.toISOString(), morning.toISOString());
  });

  it("holds a workspace while a job is processing and recovers expired leases", async () => {
    const workspaceId = await makeWorkspace();
    const first = await makeApprovedDraft(workspaceId, { body: "Sedang diproses" });
    const second = await makeApprovedDraft(workspaceId, { body: "Menunggu giliran" });
    const jobA = await enqueue(workspaceId, first.draft.id);
    const jobB = await enqueue(workspaceId, second.draft.id);
    const now = new Date();
    await scheduleWorkspaceJobs(workspaceId, now);
    await prisma.outboundJob.update({
      where: { id: jobA.jobId },
      data: {
        status: "processing",
        attempts: 1,
        quotaPeriod: null,
        leaseUntil: new Date(now.getTime() + 60_000),
      },
    });

    const blocked = await processDueJobs({ limit: 5, now });
    assert.equal(blocked.results.some((item) => item.jobId === jobB.jobId), false);
    assert.equal(
      (await prisma.outboundJob.findUniqueOrThrow({ where: { id: jobB.jobId } })).status,
      "queued"
    );

    // Lease expires: recovery marks the ambiguous in-flight job for reconciliation.
    const expiredAt = new Date(now.getTime() + 120_000);
    const recovered = await recoverExpiredLeases(expiredAt);
    assert.ok(recovered >= 1);
    const failed = await prisma.outboundJob.findUniqueOrThrow({ where: { id: jobA.jobId } });
    assert.equal(failed.status, "failed");
    assert.equal(failed.requiresReconcile, true);
    assert.equal(failed.leaseUntil, null);
    assert.match(failed.lastError ?? "", /direkonsiliasi/);
    assert.ok(
      await prisma.auditLog.findFirst({
        where: { workspaceId, entityId: jobA.jobId, action: "outbound.lease_recovered" },
      })
    );
  });

  it("retries failed jobs with Owner/Admin reconciliation guardrails", async () => {
    const workspaceId = await makeWorkspace();
    const { draft } = await makeApprovedDraft(workspaceId);
    const adminUser = await makeUser();
    const { jobId } = await enqueue(workspaceId, draft.id);
    const period = "2026-09";
    await prisma.outboundJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        channelProvider: "fonnte",
        requiresReconcile: true,
        quotaPeriod: period,
        lastError: "Hasil ambigu",
      },
    });
    await prisma.channelUsage.create({
      data: { workspaceId, providerKey: "fonnte", period, used: 1 },
    });

    await assert.rejects(
      retryFailedJob({
        workspaceId,
        jobId,
        actorUserId: adminUser,
        role: "operator",
        confirmNotDelivered: true,
      }),
      (error: unknown) => error instanceof CatalogError && error.status === 403
    );
    await assert.rejects(
      retryFailedJob({
        workspaceId,
        jobId,
        actorUserId: adminUser,
        role: "admin",
      }),
      (error: unknown) => error instanceof CatalogError && error.status === 409
    );

    const retried = await retryFailedJob({
      workspaceId,
      jobId,
      actorUserId: adminUser,
      role: "admin",
      confirmNotDelivered: true,
    });
    assert.equal(retried.status, "queued");
    assert.equal(retried.attempts, 0);
    assert.equal(retried.requiresReconcile, false);
    assert.equal(retried.quotaPeriod, null);
    assert.equal(
      (await prisma.channelUsage.findUniqueOrThrow({
        where: {
          workspaceId_providerKey_period: { workspaceId, providerKey: "fonnte", period },
        },
      })).used,
      0
    );
    assert.ok(
      await prisma.auditLog.findFirst({
        where: { workspaceId, action: "outbound.retry_queued" },
      })
    );
  });

  it("handles Fonnte accepted, retryable rejection, explicit rejection, ambiguous and opt-out", async () => {
    const previousUrl = process.env.FONNTE_API_URL;
    let reply: { status: number; body: unknown } = { status: 200, body: { status: true, id: "fn-1" } };
    const mock = await startFonnteMock(() => reply);
    process.env.FONNTE_API_URL = mock.url;
    try {
      // Accepted message counts 1 quota.
      const acceptedWs = await makeWorkspace();
      await enableFonnte(acceptedWs);
      const acceptedDraft = await makeApprovedDraft(acceptedWs, {
        channel: "whatsapp",
        contact: "0812-1111-2222",
      });
      const acceptedJob = await enqueue(acceptedWs, acceptedDraft.draft.id);
      const t0 = new Date();
      await scheduleWorkspaceJobs(acceptedWs, t0);
      const acceptedRun = await processDueJobs({ limit: 5, now: t0 });
      assert.equal(
        acceptedRun.results.find((item) => item.jobId === acceptedJob.jobId)?.outcome,
        "sent"
      );
      const accepted = await prisma.outboundJob.findUniqueOrThrow({ where: { id: acceptedJob.jobId } });
      assert.equal(accepted.providerMessageId, "fn-1");
      assert.equal(accepted.quotaPeriod, "2026-12");
      const usageAfterAccepted = await prisma.channelUsage.findUniqueOrThrow({
        where: {
          workspaceId_providerKey_period: {
            workspaceId: acceptedWs,
            providerKey: "fonnte",
            period: accepted.quotaPeriod!,
          },
        },
      });
      assert.equal(usageAfterAccepted.used, 1);
      assert.ok(mock.state.auth.includes("fonnte-token-worker"));

      // Retryable rejection releases quota reservation and schedules backoff.
      const retryWs = await makeWorkspace();
      await enableFonnte(retryWs);
      const retryDraft = await makeApprovedDraft(retryWs, {
        channel: "whatsapp",
        contact: "0812-3333-4444",
      });
      const retryJob = await enqueue(retryWs, retryDraft.draft.id);
      const retryNow = new Date();
      await scheduleWorkspaceJobs(retryWs, retryNow);
      reply = { status: 429, body: { status: false, reason: "rate limited" } };
      const retryRun = await processDueJobs({ limit: 5, now: retryNow });
      assert.equal(
        retryRun.results.find((item) => item.jobId === retryJob.jobId)?.outcome,
        "retry_wait"
      );
      const waiting = await prisma.outboundJob.findUniqueOrThrow({ where: { id: retryJob.jobId } });
      assert.equal(waiting.status, "queued");
      assert.equal(waiting.attempts, 1);
      assert.equal(waiting.nextAttemptAt.toISOString(), new Date(retryNow.getTime() + 60_000).toISOString());
      assert.equal(
        await prisma.channelUsage.count({ where: { workspaceId: retryWs, used: { gt: 0 } } }),
        0
      );
      assert.ok(
        await prisma.auditLog.findFirst({
          where: { workspaceId: retryWs, action: "outbound.retry_scheduled" },
        })
      );
      reply = { status: 200, body: { status: true, id: "fn-retry-ok" } };
      const retryOk = await processDueJobs({
        limit: 5,
        now: new Date(retryNow.getTime() + 61_000),
      });
      assert.equal(
        retryOk.results.find((item) => item.jobId === retryJob.jobId)?.outcome,
        "sent"
      );

      // Explicit rejection: failed, no quota consumption, no reconcile needed.
      const rejectWs = await makeWorkspace();
      await enableFonnte(rejectWs);
      const rejectDraft = await makeApprovedDraft(rejectWs, {
        channel: "whatsapp",
        contact: "0812-5555-6666",
      });
      const rejectJob = await enqueue(rejectWs, rejectDraft.draft.id);
      const rejectNow = new Date();
      await scheduleWorkspaceJobs(rejectWs, rejectNow);
      reply = { status: 400, body: { status: false, reason: "invalid target" } };
      const rejectRun = await processDueJobs({ limit: 5, now: rejectNow });
      assert.equal(
        rejectRun.results.find((item) => item.jobId === rejectJob.jobId)?.outcome,
        "failed"
      );
      const rejected = await prisma.outboundJob.findUniqueOrThrow({ where: { id: rejectJob.jobId } });
      assert.equal(rejected.status, "failed");
      assert.equal(rejected.requiresReconcile, false);
      assert.match(rejected.lastError ?? "", /invalid target/);
      assert.equal(
        await prisma.channelUsage.count({ where: { workspaceId: rejectWs, used: { gt: 0 } } }),
        0
      );

      // Ambiguous outcome: failed with reconcile required, conservative quota kept.
      const ambiguousWs = await makeWorkspace();
      await enableFonnte(ambiguousWs);
      const ambiguousDraft = await makeApprovedDraft(ambiguousWs, {
        channel: "whatsapp",
        contact: "0812-7777-8888",
      });
      const ambiguousJob = await enqueue(ambiguousWs, ambiguousDraft.draft.id);
      const ambiguousNow = new Date();
      await scheduleWorkspaceJobs(ambiguousWs, ambiguousNow);
      reply = { status: 500, body: { status: true } };
      const ambiguousRun = await processDueJobs({ limit: 5, now: ambiguousNow });
      assert.equal(
        ambiguousRun.results.find((item) => item.jobId === ambiguousJob.jobId)?.outcome,
        "failed_reconcile"
      );
      const ambiguous = await prisma.outboundJob.findUniqueOrThrow({ where: { id: ambiguousJob.jobId } });
      assert.equal(ambiguous.status, "failed");
      assert.equal(ambiguous.requiresReconcile, true);
      assert.equal(ambiguous.quotaPeriod, "2026-12");
      assert.equal(
        (await prisma.channelUsage.findUniqueOrThrow({
          where: {
            workspaceId_providerKey_period: {
              workspaceId: ambiguousWs,
              providerKey: "fonnte",
              period: "2026-12",
            },
          },
        })).used,
        1
      );
      // Draft remains approved so it can be reconciled and re-queued.
      assert.equal(
        (await prisma.outboundDraft.findUniqueOrThrow({ where: { id: ambiguousDraft.draft.id } })).status,
        "approved"
      );

      // Opt-out job gets canceled by the worker without touching the provider.
      const optWs = await makeWorkspace();
      await enableFonnte(optWs);
      const optDraft = await makeApprovedDraft(optWs, {
        channel: "whatsapp",
        contact: "0812-9999-0000",
        optedOut: true,
      });
      const optJob = await prisma.outboundJob.create({
        data: {
          workspaceId: optWs,
          draftId: optDraft.draft.id,
          channelProvider: "fonnte",
          idempotencyKey: `outbound:draft:${optDraft.draft.id}`,
          status: "queued",
        },
      });
      const optNow = new Date();
      await prisma.outboundJob.update({
        where: { id: optJob.id },
        data: { nextAttemptAt: optNow },
      });
      const hitsBefore = mock.state.hits;
      const optRun = await processDueJobs({ limit: 5, now: optNow });
      assert.equal(
        optRun.results.find((item) => item.jobId === optJob.id)?.outcome,
        "canceled"
      );
      assert.equal(mock.state.hits, hitsBefore);
      const canceled = await prisma.outboundJob.findUniqueOrThrow({ where: { id: optJob.id } });
      assert.equal(canceled.status, "canceled");
      assert.match(canceled.lastError ?? "", /opt-out/);
      assert.ok(
        await prisma.auditLog.findFirst({
          where: { workspaceId: optWs, action: "outbound.canceled" },
        })
      );
    } finally {
      if (previousUrl === undefined) delete process.env.FONNTE_API_URL;
      else process.env.FONNTE_API_URL = previousUrl;
      await mock.close();
    }
  });
});
