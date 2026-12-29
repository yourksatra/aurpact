import { createHash, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { InboundError, processInboundMessage } from "../dealing/inbound.ts";
import { classifyIntent } from "../dealing/state.ts";
import { logger, sanitizeError } from "../logging/logger.ts";
import { normalizeJakartaPhone } from "../dispatch/time.ts";

export class FonnteWebhookError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function timingSafeSecretEqual(provided: string, expected: string) {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export interface ParsedFonnteWebhook {
  sender: string;
  message: string;
  name: string | null;
  eventKey: string;
}

export function parseFonnteWebhookPayload(body: string, contentType = ""): ParsedFonnteWebhook {
  let record: Record<string, unknown> | null = null;
  const trimmed = body.trim();
  if (!trimmed) throw new FonnteWebhookError(400, "Payload webhook kosong.");
  if (trimmed.startsWith("{") || contentType.includes("application/json")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        record = parsed as Record<string, unknown>;
      }
    } catch {
      throw new FonnteWebhookError(400, "JSON webhook tidak valid.");
    }
  } else {
    const params = new URLSearchParams(body);
    record = Object.fromEntries(params.entries());
  }
  if (!record) throw new FonnteWebhookError(400, "Format webhook tidak dikenali.");

  const sender = String(record.sender ?? record.from ?? "").trim().slice(0, 64);
  const message = String(record.message ?? record.body ?? "").trim().slice(0, 4000);
  const nameRaw = record.name ?? record.pushname ?? null;
  const name = typeof nameRaw === "string" ? nameRaw.trim().slice(0, 120) || null : null;
  if (!sender || !message) {
    throw new FonnteWebhookError(422, "Webhook tidak memuat sender dan message.");
  }

  const explicitId = record.id ?? record.message_id ?? record.msgId ?? record.uuid;
  const timeHint = record.time ?? record.timestamp ?? record.date ?? "";
  const eventKey = typeof explicitId === "string" || typeof explicitId === "number"
    ? `id:${String(explicitId).slice(0, 120)}`
    : `sha256:${createHash("sha256")
        .update(`${sender}\n${message}\n${String(timeHint)}`, "utf8")
        .digest("hex")
        .slice(0, 48)}`;

  return { sender, message, name, eventKey };
}

async function claimEvent(workspaceId: string, eventKey: string, payload: Prisma.InputJsonValue) {
  try {
    return await prisma.webhookEvent.create({
      data: { workspaceId, providerKey: "fonnte", eventKey, status: "received", payload },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
      throw error;
    }
    const existing = await prisma.webhookEvent.findUnique({
      where: { providerKey_eventKey: { providerKey: "fonnte", eventKey } },
    });
    if (!existing) return null;
    const stale =
      existing.status === "received" &&
      existing.createdAt.getTime() < Date.now() - 2 * 60 * 1000;
    if (existing.status !== "failed" && !stale) return null;
    const removed = await prisma.webhookEvent.deleteMany({
      where: { id: existing.id, status: existing.status },
    });
    if (!removed.count) return null;
    try {
      return await prisma.webhookEvent.create({
        data: { workspaceId, providerKey: "fonnte", eventKey, status: "received", payload },
      });
    } catch (retryError) {
      if (retryError instanceof Prisma.PrismaClientKnownRequestError && retryError.code === "P2002") {
        return null;
      }
      throw retryError;
    }
  }
}

export interface FonnteInboundResult {
  duplicate: boolean;
  matched: boolean;
  optedOut: boolean;
  canceledJobs: number;
  draftId: string | null;
}

export async function processFonnteWebhookEvent(input: {
  workspaceId: string;
  payload: ParsedFonnteWebhook;
}): Promise<FonnteInboundResult> {
  const { workspaceId, payload } = input;
  const storedPayload = {
    sender: payload.sender.slice(0, 64),
    message: payload.message.slice(0, 500),
    name: payload.name,
  };
  const event = await claimEvent(workspaceId, payload.eventKey, storedPayload);
  if (!event) {
    return { duplicate: true, matched: false, optedOut: false, canceledJobs: 0, draftId: null };
  }

  try {
    const normalizedSender = normalizeJakartaPhone(payload.sender);
    const leads = await prisma.lead.findMany({
      where: { workspaceId },
      select: { id: true, contact: true, channel: true, optedOut: true },
    });
    const matches = leads.filter(
      (lead) => normalizeJakartaPhone(lead.contact) === normalizedSender
    );
    const lead =
      matches.find((item) => item.channel === "whatsapp" && !item.optedOut) ??
      matches.find((item) => item.channel === "whatsapp") ??
      matches.find((item) => !item.optedOut) ??
      matches[0] ??
      null;

    if (!lead) {
      await prisma.webhookEvent.update({
        where: { id: event.id },
        data: { status: "processed", processedAt: new Date(), error: "Lead tidak ditemukan." },
      });
      return { duplicate: false, matched: false, optedOut: false, canceledJobs: 0, draftId: null };
    }

    const isOptOut = classifyIntent(payload.message) === "opt_out";
    if (isOptOut) {
      const now = new Date();
      const outcome = await prisma.$transaction(async (tx) => {
        const current = await tx.lead.findUniqueOrThrow({ where: { id: lead.id } });
        let newlyOptedOut = false;
        if (!current.optedOut) {
          await tx.lead.update({
            where: { id: lead.id },
            data: { optedOut: true, optedOutAt: now, needsReply: false },
          });
          newlyOptedOut = true;
        }
        const canceled = await tx.outboundJob.updateMany({
          where: {
            workspaceId,
            status: { in: ["queued", "paused_quiet_hours", "paused_quota"] },
            draft: { leadId: lead.id },
          },
          data: {
            status: "canceled",
            leaseUntil: null,
            lastError: "Kontak mengirim STOP (opt-out).",
            updatedAt: now,
          },
        });
        await tx.conversationMessage.create({
          data: {
            leadId: lead.id,
            body: payload.message,
            direction: "inbound",
            intent: "opt_out",
            stage: current.stage,
            createdAt: now,
          },
        });
        if (newlyOptedOut) {
          await tx.auditLog.create({
            data: {
              workspaceId,
              action: "lead.opt_out",
              entityType: "lead",
              entityId: lead.id,
              metadata: { source: "fonnte_webhook", canceledJobs: canceled.count },
            },
          });
        }
        await tx.webhookEvent.update({
          where: { id: event.id },
          data: { status: "processed", processedAt: now },
        });
        return { canceledJobs: canceled.count, newlyOptedOut };
      }, { isolationLevel: "Serializable" });

      if (outcome.newlyOptedOut) {
        logger.info("webhook.opt_out", {
          workspaceId,
          leadId: lead.id,
          canceledJobs: outcome.canceledJobs,
        });
      }
      return {
        duplicate: false,
        matched: true,
        optedOut: true,
        canceledJobs: outcome.canceledJobs,
        draftId: null,
      };
    }

    const processed = await processInboundMessage({
      workspaceId,
      leadId: lead.id,
      message: payload.message,
      recordOnly: lead.optedOut,
    });
    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: { status: "processed", processedAt: new Date() },
    });
    return {
      duplicate: false,
      matched: true,
      optedOut: lead.optedOut,
      canceledJobs: 0,
      draftId: processed.draft?.id ?? null,
    };
  } catch (error) {
    await prisma.webhookEvent.delete({ where: { id: event.id } }).catch(() => {});
    if (error instanceof InboundError) {
      logger.warn("webhook.inbound_failed", { workspaceId, error: error.message });
      throw new FonnteWebhookError(error.status, error.message);
    }
    logger.error("webhook.processing_failed", {
      workspaceId,
      eventKey: payload.eventKey,
      error: sanitizeError(error),
    });
    throw error;
  }
}
