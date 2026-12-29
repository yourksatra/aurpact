import { prisma } from "../db.ts";
import { Prisma, type WorkspaceRole } from "@prisma/client";
import { CatalogError } from "../dealing/errors.ts";
import { findActiveChannelProvider } from "../integrations/store.ts";
import { releaseFonnteReservation } from "./quota.ts";

export const outboxJobInclude = {
  draft: { include: { lead: true, offer: { include: { product: true } } } },
} as const;

export type EnqueueSendResult = {
  jobId: string;
  status: string;
  channelProvider: string;
  reused: boolean;
};

export async function resolveProviderForChannel(workspaceId: string, channel: string) {
  if (channel === "email") return findActiveChannelProvider(workspaceId, "email");
  if (channel === "whatsapp") return findActiveChannelProvider(workspaceId, "whatsapp");
  if (channel === "mock") return process.env.NODE_ENV === "production" ? null : "mock";
  return null;
}

export async function enqueueDraftSend(
  tx: Prisma.TransactionClient,
  input: { workspaceId: string; draftId: string; actorUserId: string; workspaceName?: string }
): Promise<EnqueueSendResult> {
  const draft = await tx.outboundDraft.findUniqueOrThrow({
    where: { id: input.draftId, lead: { workspaceId: input.workspaceId } },
    include: { lead: true, offer: { include: { product: true } } },
  });
  if (draft.status !== "approved") {
    throw new CatalogError(409, "Draf harus berstatus disetujui sebelum dikirim.");
  }
  if (draft.lead.optedOut) {
    throw new CatalogError(409, "Kontak telah opt-out dan tidak dapat dikirimi pesan lagi.");
  }
  if (!draft.lead.contact.trim() || !draft.body.trim()) {
    throw new CatalogError(422, "Kontak prospek dan isi draf wajib tersedia.");
  }

  const existing = await tx.outboundJob.findFirst({
    where: { draftId: draft.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  if (existing) {
    if (existing.status === "queued" || existing.status === "paused_quiet_hours" || existing.status === "paused_quota" || existing.status === "processing") {
      return {
        jobId: existing.id,
        status: existing.status,
        channelProvider: existing.channelProvider,
        reused: true,
      };
    }
    if (existing.status === "sent") {
      throw new CatalogError(409, "Draf ini sudah terkirim.");
    }
    throw new CatalogError(409, "Draf memiliki antrean yang gagal. Gunakan aksi Retry pada antrean Outbox.");
  }

  const channelProvider = await resolveProviderForChannel(input.workspaceId, draft.lead.channel);
  if (!channelProvider) {
    const label = draft.lead.channel === "email" ? "Email" : draft.lead.channel === "whatsapp" ? "WhatsApp" : draft.lead.channel;
    throw new CatalogError(422, `Provider aktif untuk kanal ${label} belum tersedia. Atur dan aktifkan di menu Channel.`);
  }

  let job;
  try {
    job = await tx.outboundJob.create({
      data: {
        workspaceId: input.workspaceId,
        draftId: draft.id,
        channelProvider,
        idempotencyKey: `outbound:draft:${draft.id}`,
        status: "queued",
        createdById: input.actorUserId,
        approvedById: input.actorUserId,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await tx.outboundJob.findUniqueOrThrow({ where: { idempotencyKey: `outbound:draft:${draft.id}` } });
      return { jobId: raced.id, status: raced.status, channelProvider: raced.channelProvider, reused: true };
    }
    throw error;
  }

  await tx.auditLog.create({
    data: {
      workspaceId: input.workspaceId,
      actorUserId: input.actorUserId,
      action: "outbound.enqueued",
      entityType: "outbound_job",
      entityId: job.id,
      metadata: {
        draftId: draft.id,
        leadId: draft.leadId,
        channelProvider,
        channel: draft.lead.channel,
      },
    },
  });

  return {
    jobId: job.id,
    status: job.status,
    channelProvider,
    reused: false,
  };
}

export async function retryFailedJob(input: {
  workspaceId: string;
  jobId: string;
  actorUserId: string;
  role: WorkspaceRole;
  confirmNotDelivered?: boolean;
}) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.outboundJob.findUniqueOrThrow({
      where: { id: input.jobId, workspaceId: input.workspaceId },
      include: { draft: { include: { lead: true } } },
    });
    if (job.status !== "failed") {
      throw new CatalogError(409, "Hanya job berstatus failed yang dapat diantrekan ulang.");
    }
    if (job.draft.lead.optedOut) {
      throw new CatalogError(409, "Kontak telah opt-out dan tidak dapat dikirimi pesan lagi.");
    }
    if (job.requiresReconcile) {
      if (input.role !== "owner" && input.role !== "admin") {
        throw new CatalogError(403, "Rekonsiliasi hasil ambigu hanya dapat dikonfirmasi Owner atau Admin.");
      }
      if (!input.confirmNotDelivered) {
        throw new CatalogError(409, "Hasil provider ambigu. Konfirmasi manual bahwa pesan belum terkirim sebelum mengantrekan ulang.");
      }
    }
    const now = new Date();
    if (job.requiresReconcile && job.channelProvider === "fonnte" && job.quotaPeriod) {
      // Operator confirmed the ambiguous message never reached the recipient:
      // return the conservatively reserved quota before re-queuing.
      await releaseFonnteReservation(tx, job.workspaceId, job.quotaPeriod, now);
    }
    const updated = await tx.outboundJob.update({
      where: { id: job.id },
      data: {
        status: "queued",
        attempts: 0,
        nextAttemptAt: now,
        leaseUntil: null,
        lastError: null,
        requiresReconcile: false,
        quotaPeriod: null,
        providerMessageId: null,
        sentAt: null,
      },
    });
    await tx.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: "outbound.retry_queued",
        entityType: "outbound_job",
        entityId: job.id,
        metadata: {
          previousError: job.lastError,
          reconciledAmbiguous: job.requiresReconcile,
          channelProvider: job.channelProvider,
        },
      },
    });
    return updated;
  }, { isolationLevel: "Serializable" });
}
