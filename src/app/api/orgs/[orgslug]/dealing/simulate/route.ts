import { prisma } from "@/lib/db";
import { simulationSchema } from "@/lib/dealing/catalog";
import { generateDealReply } from "@/lib/dealing/brain";
import { resolveLead } from "@/lib/dealing/leads";
import { CONVERSATION_STAGES } from "@/lib/dealing/state";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{orgslug: string}> };

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const input = simulationSchema.parse(await request.json());
    const [product, existing] = await Promise.all([
      prisma.product.findUniqueOrThrow({where: {id: input.productId, workspaceId, active: true}}),
      input.leadId ? prisma.lead.findUniqueOrThrow({where: {id: input.leadId, workspaceId}}) : null,
    ]);
    const current = CONVERSATION_STAGES.find(stage => stage === existing?.stage) ?? "intro";
    const result = await generateDealReply(product, existing?.name || input.leadName || "Prospek", current, input.message, input.requestedDiscountPct);
    if (!input.persist) return Response.json({...result, leadId: existing?.id ?? null, draftId: null, offerId: null});
    const saved = await prisma.$transaction(async tx => {
      const latest = await tx.product.findUniqueOrThrow({where: {id: product.id, workspaceId, active: true}});
      const lead = await resolveLead(tx, workspaceId, input.leadId, input.leadName);
      if (latest.updatedAt.getTime() !== product.updatedAt.getTime() || (existing && existing.updatedAt.getTime() !== lead.updatedAt.getTime())) {
        throw new CatalogError(409, "Produk atau prospek berubah. Jalankan simulasi kembali.");
      }
      await tx.conversationMessage.create({data: {leadId: lead.id, body: input.message, direction: "inbound", intent: result.intent, stage: result.stage}});
      const draft = await tx.outboundDraft.create({data: {
        leadId: lead.id, body: result.draft.body, aiBody: result.draft.body, stage: result.stage,
        requiresHitl: true, auditorPassed: result.audit.passed, auditorNotes: result.audit.notes,
      }});
      await tx.lead.update({where: {id: lead.id}, data: {stage: result.stage, lastIntent: result.intent, needsReply: result.intent !== "opt_out"}});
      const offer = result.audit.passed && result.stage !== "end" && (result.intent === "close" || result.intent === "objection" || input.requestedDiscountPct > 0)
        ? await tx.dealOffer.create({data: {leadId: lead.id, productId: product.id, offeredPrice: result.priceCheck.offeredPrice, discountPct: result.priceCheck.discountPct, auditorPassed: true}})
        : null;
      if (offer) await tx.outboundDraft.update({ where: { id: draft.id }, data: { offerId: offer.id } });
      return {leadId: lead.id, draftId: draft.id, offerId: offer?.id ?? null};
    }, {isolationLevel: "Serializable"});
    return Response.json({...result, ...saved}, {status: 201});
  });
}
