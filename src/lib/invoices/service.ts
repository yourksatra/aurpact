import { Prisma, type WorkspaceRole } from "@prisma/client";
import { prisma } from "../db.ts";
import { parsePaymentPublicConfig } from "../integrations/config.ts";
import { jakartaPeriod } from "../dispatch/time.ts";

export class InvoiceError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface InvoiceActor {
  workspaceId: string;
  actorUserId: string;
  role?: WorkspaceRole;
}

const invoiceInclude = {
  offer: { include: { lead: true, product: true } },
  verifiedBy: { select: { id: true, name: true, email: true } },
} as const;

function assertCanManagePayment(role?: WorkspaceRole) {
  if (role !== "owner" && role !== "admin") {
    throw new InvoiceError(403, "Hanya Owner atau Admin yang dapat memverifikasi atau membatalkan invoice.");
  }
}

export async function listInvoices(workspaceId: string) {
  return prisma.invoice.findMany({
    where: { workspaceId },
    include: invoiceInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export async function createInvoiceForOffer(
  actor: InvoiceActor & { offerId: string }
) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`invoice:${actor.workspaceId}`}))`;

    const offer = await tx.dealOffer.findFirst({
      where: {
        id: actor.offerId,
        lead: { workspaceId: actor.workspaceId },
        product: { workspaceId: actor.workspaceId },
      },
      include: { lead: true, product: true },
    });
    if (!offer) throw new InvoiceError(404, "Penawaran tidak ditemukan.");
    if (offer.status === "paid") throw new InvoiceError(409, "Penawaran sudah lunas.");
    if (offer.status !== "approved") {
      throw new InvoiceError(422, "Penawaran harus disetujui sebelum dibuatkan invoice.");
    }

    const existing = await tx.invoice.findFirst({
      where: { workspaceId: actor.workspaceId, offerId: offer.id, status: { not: "void" } },
      include: invoiceInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    if (existing) return { invoice: existing, reused: true };

    const paymentConfig = await tx.paymentConfig.findUnique({
      where: { workspaceId_providerKey: { workspaceId: actor.workspaceId, providerKey: "manual-bank-transfer" } },
    });
    if (!paymentConfig || !paymentConfig.enabled) {
      throw new InvoiceError(422, "Rekening transfer manual belum aktif. Atur di menu Pembayaran.");
    }
    const bank = parsePaymentPublicConfig("manual-bank-transfer", paymentConfig.publicConfig);
    const period = jakartaPeriod(new Date());
    const prefix = `${bank.invoicePrefix}-${period}-`;
    const count = await tx.invoice.count({
      where: { workspaceId: actor.workspaceId, number: { startsWith: prefix } },
    });
    const number = `${prefix}${String(count + 1).padStart(4, "0")}`;
    const bankSnapshot = {
      providerKey: "manual-bank-transfer",
      bankName: bank.bankName,
      accountNumber: bank.accountNumber,
      accountHolder: bank.accountHolder,
      instructions: bank.instructions,
      invoicePrefix: bank.invoicePrefix,
    };

    const invoice = await tx.invoice.create({
      data: {
        workspaceId: actor.workspaceId,
        offerId: offer.id,
        number,
        amount: offer.offeredPrice,
        currency: offer.product.currency,
        status: "unpaid",
        bankSnapshot,
      },
      include: invoiceInclude,
    });
    await tx.auditLog.create({
      data: {
        workspaceId: actor.workspaceId,
        actorUserId: actor.actorUserId,
        action: "invoice.created",
        entityType: "invoice",
        entityId: invoice.id,
        metadata: {
          number: invoice.number,
          offerId: offer.id,
          leadId: offer.leadId,
          amount: invoice.amount,
          currency: invoice.currency,
        },
      },
    });
    return { invoice, reused: false };
  }, { isolationLevel: "Serializable", timeout: 15_000 });
}

export async function submitInvoicePayment(input: InvoiceActor & { invoiceId: string; note: string }) {
  const note = input.note.trim();
  if (note.length < 3 || note.length > 1000) {
    throw new InvoiceError(422, "Catatan bukti pembayaran wajib diisi (3–1000 karakter).");
  }
  return prisma.$transaction(async (tx) => {
    const current = await tx.invoice.findFirst({
      where: { id: input.invoiceId, workspaceId: input.workspaceId },
      include: invoiceInclude,
    });
    if (!current) throw new InvoiceError(404, "Invoice tidak ditemukan.");
    if (current.status === "awaiting_verification" && current.paymentNote === note) {
      return { invoice: current, reused: true };
    }
    if (current.status !== "unpaid" && current.status !== "awaiting_verification") {
      throw new InvoiceError(409, "Status invoice tidak dapat diubah menjadi menunggu verifikasi.");
    }
    const updated = await tx.invoice.update({
      where: { id: current.id },
      data: { status: "awaiting_verification", paymentNote: note },
      include: invoiceInclude,
    });
    await tx.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: "invoice.payment_submitted",
        entityType: "invoice",
        entityId: updated.id,
        metadata: {
          number: updated.number,
          previousStatus: current.status,
          status: updated.status,
          note,
        },
      },
    });
    return { invoice: updated, reused: false };
  }, { isolationLevel: "Serializable" });
}

export async function verifyInvoicePaid(input: InvoiceActor & { invoiceId: string }) {
  assertCanManagePayment(input.role);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const current = await tx.invoice.findFirst({
      where: { id: input.invoiceId, workspaceId: input.workspaceId },
      include: invoiceInclude,
    });
    if (!current) throw new InvoiceError(404, "Invoice tidak ditemukan.");
    if (current.status === "paid") {
      return { invoice: current, alreadyPaid: true };
    }
    if (current.status === "void") {
      throw new InvoiceError(409, "Invoice yang dibatalkan tidak dapat ditandai lunas.");
    }
    if (current.status !== "unpaid" && current.status !== "awaiting_verification") {
      throw new InvoiceError(409, "Status invoice tidak dapat ditandai lunas.");
    }

    const updated = await tx.invoice.update({
      where: { id: current.id },
      data: {
        status: "paid",
        paidAt: now,
        verifiedById: input.actorUserId,
      },
      include: invoiceInclude,
    });
    await tx.dealOffer.update({
      where: { id: current.offerId },
      data: { status: "paid" },
    });
    await tx.lead.update({
      where: { id: current.offer.leadId },
      data: { pipeline: "won", needsReply: false },
    });
    await tx.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: "invoice.verified_paid",
        entityType: "invoice",
        entityId: updated.id,
        metadata: {
          number: updated.number,
          offerId: current.offerId,
          leadId: current.offer.leadId,
          amount: updated.amount,
          currency: updated.currency,
          previousStatus: current.status,
        },
      },
    });
    return { invoice: updated, alreadyPaid: false };
  }, { isolationLevel: "Serializable" });
}

export async function voidInvoice(input: InvoiceActor & { invoiceId: string; reason: string }) {
  assertCanManagePayment(input.role);
  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 500) {
    throw new InvoiceError(422, "Alasan pembatalan invoice wajib diisi (3–500 karakter).");
  }
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const current = await tx.invoice.findFirst({
      where: { id: input.invoiceId, workspaceId: input.workspaceId },
      include: invoiceInclude,
    });
    if (!current) throw new InvoiceError(404, "Invoice tidak ditemukan.");
    if (current.status === "void") {
      return { invoice: current, alreadyVoid: true };
    }
    if (current.status === "paid") {
      throw new InvoiceError(409, "Invoice yang sudah lunas tidak dapat dibatalkan.");
    }
    const updated = await tx.invoice.update({
      where: { id: current.id },
      data: {
        status: "void",
        voidReason: reason,
        voidedAt: now,
      },
      include: invoiceInclude,
    });
    await tx.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: "invoice.voided",
        entityType: "invoice",
        entityId: updated.id,
        metadata: {
          number: updated.number,
          offerId: current.offerId,
          previousStatus: current.status,
          reason,
        },
      },
    });
    return { invoice: updated, alreadyVoid: false };
  }, { isolationLevel: "Serializable" });
}

export function isInvoiceError(error: unknown): error is InvoiceError {
  return error instanceof InvoiceError;
}

export function isRetryablePrismaError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}
