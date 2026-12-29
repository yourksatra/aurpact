import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { MockChannelAdapter } from "../adapters/channel.ts";
import { loadActiveFonnteConfig, loadActiveGmailConfig } from "../integrations/store.ts";
import { sendFonnteMessage, type FonnteOutcome } from "../integrations/fonnte.ts";
import { sendGmailMessage, SmtpError } from "../integrations/gmail-smtp.ts";
import { logger, sanitizeError } from "../logging/logger.ts";
import {
  isQuietHours,
  nextJakartaPeriodStart,
  nextQuietHoursEnd,
  retryDelayMs,
  normalizeJakartaPhone,
} from "./time.ts";
import { releaseFonnteReservation, reserveFonnteQuota } from "./quota.ts";

const LEASE_MS = 60_000;
const MAX_ATTEMPTS = 5;
const WEBHOOK_RETENTION_DAYS = Number(process.env.WEBHOOK_RETENTION_DAYS || 30);

export type WorkerResult = {
  jobId: string;
  outcome:
    | "sent"
    | "retry_wait"
    | "failed"
    | "failed_reconcile"
    | "paused_quiet_hours"
    | "paused_pacing"
    | "paused_quota"
    | "canceled"
    | "provider_unavailable";
};

type ClaimResult =
  | { kind: "empty" }
  | { kind: "busy" }
  | { kind: "paused"; result: WorkerResult }
  | { kind: "claimed"; jobId: string; workspaceId: string; quotaPeriod: string | null };

const jobInclude = {
  draft: { include: { lead: true, offer: { include: { product: true } } } },
  workspace: true,
} as const;

export async function recoverExpiredLeases(now: Date = new Date()) {
  const stale = await prisma.outboundJob.findMany({
    where: { status: "processing", leaseUntil: { lt: now } },
    select: { id: true, workspaceId: true, channelProvider: true },
    take: 100,
  });
  if (!stale.length) return 0;
  const ids = stale.map((job) => job.id);
  const result = await prisma.outboundJob.updateMany({
    where: { id: { in: ids }, status: "processing", leaseUntil: { lt: now } },
    data: {
      status: "failed",
      requiresReconcile: true,
      leaseUntil: null,
      lastError: "Worker berhenti saat memproses; status pengiriman perlu direkonsiliasi.",
      updatedAt: now,
    },
  });
  if (result.count) {
    await prisma.auditLog.createMany({
      data: stale.map((job) => ({
        workspaceId: job.workspaceId,
        action: "outbound.lease_recovered",
        entityType: "outbound_job",
        entityId: job.id,
        metadata: { channelProvider: job.channelProvider, requiresReconcile: true },
      })),
    });
    logger.warn("dispatch.lease_recovered", { count: result.count });
  }
  return result.count;
}

async function claimNextJob(now: Date): Promise<ClaimResult> {
  return prisma.$transaction(async (tx) => {
    const candidates = await tx.$queryRaw<Array<{ id: string; workspaceId: string }>>`
      SELECT j."id", j."workspaceId"
      FROM "outbound_jobs" j
      WHERE j."status" IN ('queued', 'paused_quiet_hours', 'paused_quota')
        AND j."nextAttemptAt" <= ${now}
        AND NOT EXISTS (
          SELECT 1 FROM "outbound_jobs" p
          WHERE p."workspaceId" = j."workspaceId"
            AND p."status" = 'processing'
        )
      ORDER BY j."nextAttemptAt" ASC, j."createdAt" ASC, j."id" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    `;
    if (!candidates.length) return { kind: "empty" };
    const candidate = candidates[0];

    const locks = await tx.$queryRaw<Array<{ locked: boolean }>>`
      SELECT pg_try_advisory_xact_lock(hashtext(${candidate.workspaceId})::bigint) AS locked
    `;
    if (!locks[0]?.locked) return { kind: "busy" };

    const job = await tx.outboundJob.findUniqueOrThrow({
      where: { id: candidate.id },
      include: jobInclude,
    });

    if (job.draft.lead.optedOut) {
      await tx.outboundJob.update({
        where: { id: job.id },
        data: {
          status: "canceled",
          leaseUntil: null,
          lastError: "Kontak telah opt-out; pengiriman dibatalkan.",
          updatedAt: now,
        },
      });
      await tx.auditLog.create({
        data: {
          workspaceId: job.workspaceId,
          action: "outbound.canceled",
          entityType: "outbound_job",
          entityId: job.id,
          metadata: { reason: "opt_out", draftId: job.draftId },
        },
      });
      return { kind: "paused", result: { jobId: job.id, outcome: "canceled" } };
    }

    if (job.draft.status !== "approved") {
      await tx.outboundJob.update({
        where: { id: job.id },
        data: {
          status: "failed",
          leaseUntil: null,
          requiresReconcile: false,
          lastError: "Draf tidak lagi berstatus disetujui; antrekan ulang setelah persetujuan.",
          updatedAt: now,
        },
      });
      await tx.auditLog.create({
        data: {
          workspaceId: job.workspaceId,
          action: "outbound.failed",
          entityType: "outbound_job",
          entityId: job.id,
          metadata: { reason: "draft_not_approved" },
        },
      });
      return { kind: "paused", result: { jobId: job.id, outcome: "failed" } };
    }

    if (job.channelProvider === "mock") {
      if (process.env.NODE_ENV === "production") {
        await failUnavailable(tx, job, now, "Adapter mock tidak tersedia di production.");
        return { kind: "paused", result: { jobId: job.id, outcome: "provider_unavailable" } };
      }
    } else if (job.channelProvider === "gmail-smtp") {
      const config = await tx.channelConfig.findUnique({
        where: { workspaceId_providerKey: { workspaceId: job.workspaceId, providerKey: "gmail-smtp" } },
        select: { enabled: true },
      });
      if (!config?.enabled) {
        await failUnavailable(tx, job, now, "Provider Gmail SMTP tidak aktif.");
        return { kind: "paused", result: { jobId: job.id, outcome: "provider_unavailable" } };
      }
    } else if (job.channelProvider === "fonnte") {
      const config = await tx.channelConfig.findUnique({
        where: { workspaceId_providerKey: { workspaceId: job.workspaceId, providerKey: "fonnte" } },
        select: { enabled: true },
      });
      if (!config?.enabled) {
        await failUnavailable(tx, job, now, "Provider Fonnte tidak aktif.");
        return { kind: "paused", result: { jobId: job.id, outcome: "provider_unavailable" } };
      }
    } else {
      await failUnavailable(tx, job, now, "Adapter channel belum tersedia.");
      return { kind: "paused", result: { jobId: job.id, outcome: "provider_unavailable" } };
    }

    if (isQuietHours(now, job.workspace.quietHoursStart, job.workspace.quietHoursEnd)) {
      const nextAttemptAt = nextQuietHoursEnd(now, job.workspace.quietHoursEnd);
      await tx.outboundJob.update({
        where: { id: job.id },
        data: { status: "paused_quiet_hours", nextAttemptAt, leaseUntil: null, updatedAt: now },
      });
      return { kind: "paused", result: { jobId: job.id, outcome: "paused_quiet_hours" } };
    }

    const pacingLimit = Math.max(1, job.workspace.pacingPerHour);
    const windowStart = new Date(now.getTime() - 60 * 60 * 1000);
    const sentInWindow = await tx.outboundJob.findMany({
      where: {
        workspaceId: job.workspaceId,
        status: "sent",
        sentAt: { gte: windowStart },
      },
      orderBy: [{ sentAt: "asc" }, { id: "asc" }],
      select: { sentAt: true },
    });
    if (sentInWindow.length >= pacingLimit) {
      const earliest = sentInWindow[0]?.sentAt;
      let nextAttemptAt = earliest ? new Date(earliest.getTime() + 60 * 60 * 1000) : new Date(now.getTime() + 60_000);
      if (nextAttemptAt.getTime() <= now.getTime()) nextAttemptAt = new Date(now.getTime() + 60_000);
      await tx.outboundJob.update({
        where: { id: job.id },
        data: {
          status: "queued",
          nextAttemptAt,
          leaseUntil: null,
          lastError: `Menunggu pacing ${pacingLimit} pesan/jam.`,
          updatedAt: now,
        },
      });
      return { kind: "paused", result: { jobId: job.id, outcome: "paused_pacing" } };
    }

    let quotaPeriod: string | null = null;
    if (job.channelProvider === "fonnte") {
      const reservation = await reserveFonnteQuota(tx, job.workspaceId, now);
      if (!reservation.reserved) {
        await tx.outboundJob.update({
          where: { id: job.id },
          data: {
            status: "paused_quota",
            nextAttemptAt: nextJakartaPeriodStart(now),
            leaseUntil: null,
            lastError: "Kuota bulanan Fonnte habis (1.000 pesan); menunggu periode berikutnya.",
            updatedAt: now,
          },
        });
        return { kind: "paused", result: { jobId: job.id, outcome: "paused_quota" } };
      }
      quotaPeriod = reservation.period;
    }

    await tx.outboundJob.update({
      where: { id: job.id },
      data: {
        status: "processing",
        attempts: { increment: 1 },
        leaseUntil: new Date(now.getTime() + LEASE_MS),
        quotaPeriod,
        updatedAt: now,
      },
    });
    return { kind: "claimed", jobId: job.id, workspaceId: job.workspaceId, quotaPeriod };
  }, { isolationLevel: "ReadCommitted", timeout: 10_000 });
}

async function failUnavailable(tx: Prisma.TransactionClient, job: { id: string; workspaceId: string; draftId: string }, now: Date, reason: string) {
  await tx.outboundJob.update({
    where: { id: job.id },
    data: { status: "failed", leaseUntil: null, requiresReconcile: false, lastError: reason, updatedAt: now },
  });
  await tx.auditLog.create({
    data: {
      workspaceId: job.workspaceId,
      action: "outbound.failed",
      entityType: "outbound_job",
      entityId: job.id,
      metadata: { reason: "provider_unavailable", draftId: job.draftId },
    },
  });
}

type DeliveryOutcome =
  | { kind: "accepted"; providerMessageId: string }
  | { kind: "rejected"; error: string; retryable: boolean }
  | { kind: "ambiguous"; error: string };

export function classifySmtpError(error: unknown, appPassword: string): DeliveryOutcome {
  if (error instanceof SmtpError) {
    const message = sanitizeError(error, [appPassword]);
    if (error.stage === "data") {
      return { kind: "ambiguous", error: `Hasil SMTP ambigu setelah DATA: ${message}` };
    }
    const retryable = ["connection", "greeting", "ehlo", "starttls", "timeout"].includes(error.stage) ||
      (typeof error.code === "number" && error.code >= 400 && error.code < 500);
    return { kind: "rejected", error: message, retryable };
  }
  return { kind: "rejected", error: sanitizeError(error, [appPassword]), retryable: false };
}

async function deliver(jobId: string, quotaPeriod: string | null): Promise<DeliveryOutcome> {
  const job = await prisma.outboundJob.findUniqueOrThrow({
    where: { id: jobId },
    include: jobInclude,
  });
  const to = job.draft.lead.contact.trim();
  const body = job.draft.body;

  if (job.channelProvider === "mock") {
    if (process.env.NODE_ENV === "production") {
      return { kind: "rejected", error: "Adapter mock tidak tersedia di production.", retryable: false };
    }
    try {
      const sent = await new MockChannelAdapter().send({ to, body, metadata: { draftId: job.draftId } });
      return { kind: "accepted", providerMessageId: sent.providerMessageId };
    } catch (error) {
      return { kind: "rejected", error: sanitizeError(error), retryable: false };
    }
  }

  if (job.channelProvider === "fonnte") {
    try {
      const loaded = await loadActiveFonnteConfig(job.workspaceId);
      if (!loaded) return { kind: "rejected", error: "Provider Fonnte tidak aktif.", retryable: false };
      const target = normalizeJakartaPhone(to);
      if (target.length < 8 || target.length > 20) {
        return { kind: "rejected", error: "Nomor WhatsApp pada lead tidak valid.", retryable: false };
      }
      const outcome: FonnteOutcome = await sendFonnteMessage({
        token: loaded.token,
        target,
        message: body,
      });
      if (outcome.kind === "accepted") {
        return { kind: "accepted", providerMessageId: outcome.providerMessageId };
      }
      if (outcome.kind === "rejected") {
        return { kind: "rejected", error: sanitizeError(outcome.error, [loaded.token]), retryable: outcome.retryable };
      }
      return { kind: "ambiguous", error: sanitizeError(outcome.error, [loaded.token]) };
    } catch (error) {
      return { kind: "ambiguous", error: sanitizeError(error) };
    }
  }

  if (job.channelProvider === "gmail-smtp") {
    let appPassword = "";
    try {
      const loaded = await loadActiveGmailConfig(job.workspaceId);
      if (!loaded) return { kind: "rejected", error: "Provider Gmail SMTP tidak aktif.", retryable: false };
      appPassword = loaded.appPassword;
      if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) {
        return { kind: "rejected", error: "Alamat email pada lead tidak valid.", retryable: false };
      }
      const subject = job.draft.offer
        ? `Penawaran ${job.draft.offer.product.name} — ${job.workspace.name}`
        : `Balasan ${job.workspace.name}`;
      const sent = await sendGmailMessage({
        config: loaded.publicConfig,
        appPassword,
        to,
        subject,
        text: body,
        timeoutMs: 15_000,
      });
      return { kind: "accepted", providerMessageId: sent.providerMessageId };
    } catch (error) {
      return classifySmtpError(error, appPassword);
    }
  }

  void quotaPeriod;
  return { kind: "rejected", error: "Adapter channel belum tersedia.", retryable: false };
}

async function finalizeAccepted(jobId: string, providerMessageId: string, now: Date) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.outboundJob.findUniqueOrThrow({
      where: { id: jobId },
      include: { draft: true },
    });
    if (job.status === "sent") return "sent" as const;

    await tx.outboundJob.update({
      where: { id: jobId },
      data: {
        status: "sent",
        providerMessageId,
        sentAt: now,
        leaseUntil: null,
        lastError: null,
        requiresReconcile: false,
        updatedAt: now,
      },
    });
    await tx.outboundDraft.update({
      where: { id: job.draftId },
      data: { status: "sent", sentAt: now },
    });
    await tx.conversationMessage.create({
      data: {
        leadId: job.draft.leadId,
        body: job.draft.body,
        direction: "outbound",
        stage: job.draft.stage,
        createdAt: now,
      },
    });
    await tx.auditLog.create({
      data: {
        workspaceId: job.workspaceId,
        action: "outbound.sent",
        entityType: "outbound_job",
        entityId: job.id,
        metadata: {
          providerKey: job.channelProvider,
          draftId: job.draftId,
          providerMessageId,
          attempts: job.attempts,
        },
      },
    });
    return "sent" as const;
  }, { isolationLevel: "Serializable" });
}

async function finalizeNotAccepted(
  jobId: string,
  quotaPeriod: string | null,
  outcome: Extract<DeliveryOutcome, { kind: "rejected" }>,
  now: Date
) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.outboundJob.findUniqueOrThrow({ where: { id: jobId } });
    if (job.status === "sent") return "sent" as const;
    if (quotaPeriod) {
      await releaseFonnteReservation(tx, job.workspaceId, quotaPeriod, now);
    }
    const retry = outcome.retryable && job.attempts < MAX_ATTEMPTS;
    if (retry) {
      await tx.outboundJob.update({
        where: { id: jobId },
        data: {
          status: "queued",
          nextAttemptAt: new Date(now.getTime() + retryDelayMs(job.attempts)),
          leaseUntil: null,
          lastError: outcome.error,
          requiresReconcile: false,
          quotaPeriod: null,
          updatedAt: now,
        },
      });
      await tx.auditLog.create({
        data: {
          workspaceId: job.workspaceId,
          action: "outbound.retry_scheduled",
          entityType: "outbound_job",
          entityId: job.id,
          metadata: { providerKey: job.channelProvider, attempts: job.attempts, error: outcome.error },
        },
      });
      return "retry_wait" as const;
    }

    await tx.outboundJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        leaseUntil: null,
        lastError: outcome.error,
        requiresReconcile: false,
        quotaPeriod: null,
        updatedAt: now,
      },
    });
    await tx.auditLog.create({
      data: {
        workspaceId: job.workspaceId,
        action: "outbound.failed",
        entityType: "outbound_job",
        entityId: job.id,
        metadata: { providerKey: job.channelProvider, attempts: job.attempts, retryable: outcome.retryable, error: outcome.error },
      },
    });
    return "failed" as const;
  }, { isolationLevel: "Serializable" });
}

async function finalizeAmbiguous(jobId: string, error: string, now: Date) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.outboundJob.findUniqueOrThrow({ where: { id: jobId } });
    if (job.status === "sent") return "sent" as const;
    await tx.outboundJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        leaseUntil: null,
        lastError: error,
        requiresReconcile: true,
        updatedAt: now,
      },
    });
    await tx.auditLog.create({
      data: {
        workspaceId: job.workspaceId,
        action: "outbound.failed_reconcile",
        entityType: "outbound_job",
        entityId: job.id,
        metadata: { providerKey: job.channelProvider, attempts: job.attempts, error },
      },
    });
    return "failed_reconcile" as const;
  }, { isolationLevel: "Serializable" });
}

async function cleanupWebhookEvents(now: Date) {
  const cutoff = new Date(now.getTime() - WEBHOOK_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const result = await prisma.webhookEvent.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });
  if (result.count) logger.info("webhooks.retention_cleanup", { count: result.count, retentionDays: WEBHOOK_RETENTION_DAYS });
  return result.count;
}

export async function processDueJobs(options: { limit?: number; now?: Date } = {}) {
  const limit = Math.max(1, Math.min(100, options.limit ?? 25));
  const results: WorkerResult[] = [];

  await recoverExpiredLeases(options.now ?? new Date());
  if (!options.now) await cleanupWebhookEvents(new Date());

  for (let index = 0; index < limit; index += 1) {
    const now = options.now ?? new Date();
    let claim: ClaimResult;
    try {
      claim = await claimNextJob(now);
    } catch (error) {
      logger.error("dispatch.claim_failed", { error: sanitizeError(error) });
      break;
    }
    if (claim.kind === "empty" || claim.kind === "busy") break;
    if (claim.kind === "paused") {
      results.push(claim.result);
      continue;
    }

    let finalOutcome: WorkerResult["outcome"];
    try {
      const outcome = await deliver(claim.jobId, claim.quotaPeriod);
      if (outcome.kind === "accepted") {
        finalOutcome = await finalizeAccepted(claim.jobId, outcome.providerMessageId, now);
      } else if (outcome.kind === "rejected") {
        finalOutcome = await finalizeNotAccepted(claim.jobId, claim.quotaPeriod, outcome, now);
      } else {
        finalOutcome = await finalizeAmbiguous(claim.jobId, outcome.error, now);
      }
    } catch (error) {
      // Unexpected failure after claim: leave to lease recovery (treated as ambiguous).
      logger.error("dispatch.delivery_error", { jobId: claim.jobId, error: sanitizeError(error) });
      break;
    }
    results.push({ jobId: claim.jobId, outcome: finalOutcome });
  }

  return { processed: results.filter((result) => result.outcome !== "paused_pacing" && result.outcome !== "paused_quiet_hours" && result.outcome !== "paused_quota").length, results };
}
