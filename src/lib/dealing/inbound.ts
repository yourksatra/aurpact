import { prisma } from "../db.ts";
import { generateDealReply } from "./brain.ts";
import { terminalPipeline } from "./pipeline.ts";
import { CONVERSATION_STAGES } from "./state.ts";

export class InboundError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ProcessInboundInput {
  workspaceId: string;
  leadId: string;
  message: string;
  productId?: string;
  requestedDiscountPct?: number;
  /** When true, only records the inbound message (e.g. opt-out or no product). */
  recordOnly?: boolean;
}

export async function processInboundMessage(input: ProcessInboundInput) {
  const leadWhere = { id: input.leadId, workspaceId: input.workspaceId };
  const lead = await prisma.lead.findFirst({ where: leadWhere });
  if (!lead) throw new InboundError(404, "Data tidak ditemukan.");

  if (lead.optedOut && !input.recordOnly) {
    throw new InboundError(409, "Kontak telah opt-out dan tidak dapat diproses untuk pengiriman.");
  }

  const product = input.productId
    ? await prisma.product.findFirst({
        where: { id: input.productId, workspaceId: input.workspaceId, active: true },
      })
    : await prisma.product.findFirst({
        where: { workspaceId: input.workspaceId, active: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });

  if (input.recordOnly || !product) {
    return prisma.$transaction(async (tx) => {
      const inbound = await tx.conversationMessage.create({
        data: {
          leadId: lead.id,
          body: input.message,
          direction: "inbound",
          stage: CONVERSATION_STAGES.find((value) => value === lead.stage) ?? "intro",
        },
      });
      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: { needsReply: !lead.optedOut },
      });
      return { lead: updatedLead, inbound, draft: null, offer: null, audit: null };
    }, { isolationLevel: "Serializable" });
  }

  if (!input.productId && input.productId !== undefined) {
    throw new InboundError(422, "Pilih produk aktif di workspace.");
  }
  if (input.productId && !product) {
    throw new InboundError(422, "Pilih produk aktif di workspace.");
  }

  const stage = CONVERSATION_STAGES.find((value) => value === lead.stage) ?? "intro";
  const result = await generateDealReply(
    product,
    lead.name,
    stage,
    input.message,
    input.requestedDiscountPct ?? 0,
    input.workspaceId
  );

  const saved = await prisma.$transaction(async (tx) => {
    const [latestLead, latestProduct] = await Promise.all([
      tx.lead.findFirst({ where: leadWhere }),
      tx.product.findUniqueOrThrow({ where: { id: product.id, workspaceId: input.workspaceId, active: true } }),
    ]);
    if (!latestLead) throw new InboundError(404, "Data tidak ditemukan.");
    if (
      latestLead.updatedAt.getTime() !== lead.updatedAt.getTime() ||
      latestProduct.updatedAt.getTime() !== product.updatedAt.getTime()
    ) {
      throw new InboundError(409, "Lead atau produk berubah. Ulangi simulasi pesan.");
    }

    const inbound = await tx.conversationMessage.create({
      data: {
        leadId: lead.id,
        body: input.message,
        direction: "inbound",
        intent: result.intent,
        stage: result.stage,
      },
    });
    const createOffer =
      !terminalPipeline(latestLead.pipeline) &&
      result.stage !== "end" &&
      result.audit.passed &&
      (result.intent === "close" ||
        result.intent === "objection" ||
        (input.requestedDiscountPct ?? 0) > 0);
    const offer = createOffer
      ? await tx.dealOffer.create({
          data: {
            leadId: lead.id,
            productId: product.id,
            offeredPrice: result.priceCheck.offeredPrice,
            discountPct: result.priceCheck.discountPct,
            auditorPassed: true,
          },
        })
      : null;
    const draft = await tx.outboundDraft.create({
      data: {
        leadId: lead.id,
        offerId: offer?.id,
        body: result.draft.body,
        aiBody: result.draft.body,
        stage: result.stage,
        requiresHitl: true,
        auditorPassed: result.audit.passed,
        auditorNotes: result.audit.notes,
      },
    });
    const updatedLead = await tx.lead.update({
      where: { id: lead.id },
      data: { stage: result.stage, lastIntent: result.intent, needsReply: result.stage !== "end" },
    });
    return { lead: updatedLead, inbound, draft, offer, audit: result.audit };
  }, { isolationLevel: "Serializable" });

  return saved;
}
