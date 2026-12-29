import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { hasDatabase, prepareTestEnv } from "./helpers/env.ts";

prepareTestEnv();

const {
  parseFonnteWebhookPayload,
  processFonnteWebhookEvent,
  timingSafeSecretEqual,
} = await import("../src/lib/integrations/fonnte-webhook.ts");
const { sealIntegrationSecret } = await import("../src/lib/security/secrets.ts");

describe("Fonnte webhook parsing and secret verification", () => {
  it("parses JSON and form payloads with stable event keys", () => {
    const json = parseFonnteWebhookPayload(
      JSON.stringify({ sender: "6281234567890", message: "STOP", name: "Budi", id: "evt-1" }),
      "application/json"
    );
    assert.equal(json.sender, "6281234567890");
    assert.equal(json.message, "STOP");
    assert.equal(json.eventKey, "id:evt-1");

    const form = parseFonnteWebhookPayload(
      "sender=6281234567890&message=Halo&name=Siti",
      "application/x-www-form-urlencoded"
    );
    assert.equal(form.message, "Halo");
    assert.match(form.eventKey, /^sha256:[a-f0-9]{48}$/);
    assert.throws(() => parseFonnteWebhookPayload("", "application/json"));
    assert.throws(() => parseFonnteWebhookPayload("{}", "application/json"));
  });

  it("compares webhook secrets safely", () => {
    assert.equal(timingSafeSecretEqual("secret-123", "secret-123"), true);
    assert.equal(timingSafeSecretEqual("secret-123", "secret-124"), false);
    assert.equal(timingSafeSecretEqual("", "secret-123"), false);
  });
});

describe("Fonnte webhook inbound and STOP opt-out", { skip: !hasDatabase() }, () => {
  let prisma: typeof import("../src/lib/db.ts").prisma;
  let workspaceId = "";
  let leadId = "";
  let productId = "";

  before(async () => {
    prisma = (await import("../src/lib/db.ts")).prisma;
    const workspace = await prisma.workspace.create({
      data: { name: "Webhook Test", slug: `test-webhook-${randomUUID()}` },
    });
    workspaceId = workspace.id;
    const product = await prisma.product.create({
      data: {
        workspaceId,
        sku: `SKU-${randomUUID().slice(0, 8)}`,
        name: "Paket Uji",
        description: "Paket untuk pengujian webhook.",
        basePrice: 1_000_000,
        minPrice: 800_000,
        maxDiscountPct: 20,
        verifiedFacts: ["Harga resmi Rp1.000.000"],
      },
    });
    productId = product.id;
    const lead = await prisma.lead.create({
      data: { workspaceId, name: "Budi", contact: "0812-3456-7890", channel: "whatsapp" },
    });
    leadId = lead.id;
    await prisma.channelConfig.create({
      data: {
        workspaceId,
        providerKey: "fonnte",
        publicConfig: {},
        encryptedSecrets: sealIntegrationSecret("fonnte-token", workspaceId, "fonnte"),
        webhookSecretEncrypted: sealIntegrationSecret(
          "webhook-secret-123456",
          workspaceId,
          "fonnte:webhook"
        ),
        enabled: true,
      },
    });
  });

  after(async () => {
    await prisma.workspace.deleteMany({ where: { id: workspaceId } });
    await prisma.$disconnect();
  });

  it("records inbound message and creates guarded draft before opt-out", async () => {
    const result = await processFonnteWebhookEvent({
      workspaceId,
      payload: {
        sender: "081234567890",
        message: "Berapa harga paketnya?",
        name: "Budi",
        eventKey: `inbound-${randomUUID()}`,
      },
    });
    assert.equal(result.matched, true);
    assert.equal(result.optedOut, false);
    assert.ok(result.draftId);
    const inbound = await prisma.conversationMessage.findFirst({
      where: { leadId, direction: "inbound" },
      orderBy: { createdAt: "desc" },
    });
    assert.equal(inbound?.body, "Berapa harga paketnya?");
    const draft = await prisma.outboundDraft.findUniqueOrThrow({
      where: { id: result.draftId! },
    });
    assert.equal(draft.status, "draft");
    assert.equal(draft.requiresHitl, true);
  });

  it("handles STOP idempotently, cancels queued jobs and blocks further sends", async () => {
    const approvedDraft = await prisma.outboundDraft.create({
      data: {
        leadId,
        body: "Pesan penawaran",
        aiBody: "Pesan penawaran",
        stage: "close",
        status: "approved",
        approvedAt: new Date(),
        auditorPassed: true,
      },
    });
    await prisma.outboundJob.create({
      data: {
        workspaceId,
        draftId: approvedDraft.id,
        channelProvider: "fonnte",
        idempotencyKey: `test-job-${randomUUID()}`,
        status: "queued",
      },
    });

    const eventKey = `stop-${randomUUID()}`;
    const first = await processFonnteWebhookEvent({
      workspaceId,
      payload: { sender: "6281234567890", message: "STOP", name: "Budi", eventKey },
    });
    assert.equal(first.optedOut, true);
    assert.equal(first.canceledJobs, 1);

    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    assert.equal(lead.optedOut, true);
    assert.ok(lead.optedOutAt);
    assert.equal(lead.needsReply, false);

    const job = await prisma.outboundJob.findFirstOrThrow({
      where: { draftId: approvedDraft.id },
    });
    assert.equal(job.status, "canceled");
    assert.match(job.lastError ?? "", /STOP/);

    const messagesAfterOptOut = await prisma.conversationMessage.count({
      where: { leadId, intent: "opt_out" },
    });
    const auditsAfterOptOut = await prisma.auditLog.count({
      where: { workspaceId, action: "lead.opt_out" },
    });
    assert.equal(messagesAfterOptOut, 1);
    assert.equal(auditsAfterOptOut, 1);

    const duplicate = await processFonnteWebhookEvent({
      workspaceId,
      payload: { sender: "6281234567890", message: "STOP", name: "Budi", eventKey },
    });
    assert.equal(duplicate.duplicate, true);
    assert.equal(
      await prisma.conversationMessage.count({ where: { leadId, intent: "opt_out" } }),
      1
    );
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "lead.opt_out" } }),
      1
    );

    const secondStop = await processFonnteWebhookEvent({
      workspaceId,
      payload: {
        sender: "6281234567890",
        message: "stop lagi",
        name: "Budi",
        eventKey: `stop-${randomUUID()}`,
      },
    });
    assert.equal(secondStop.optedOut, true);
    assert.equal(secondStop.canceledJobs, 0);
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "lead.opt_out" } }),
      1
    );

    const afterOptOut = await processFonnteWebhookEvent({
      workspaceId,
      payload: {
        sender: "6281234567890",
        message: "Halo lagi",
        name: "Budi",
        eventKey: `after-${randomUUID()}`,
      },
    });
    assert.equal(afterOptOut.optedOut, true);
    assert.equal(afterOptOut.draftId, null);
  });

  it("marks unmatched senders as processed without creating drafts", async () => {
    const result = await processFonnteWebhookEvent({
      workspaceId,
      payload: {
        sender: "089999999999",
        message: "Halo",
        name: "Orang Lain",
        eventKey: `unknown-${randomUUID()}`,
      },
    });
    assert.equal(result.matched, false);
    assert.equal(result.draftId, null);
    const event = await prisma.webhookEvent.findFirst({
      where: { workspaceId, status: "processed", error: "Lead tidak ditemukan." },
    });
    assert.ok(event);
  });
});
