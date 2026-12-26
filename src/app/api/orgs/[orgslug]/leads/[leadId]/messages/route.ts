import { z } from "zod";
import { prisma } from "@/lib/db";
import { generateDealReply } from "@/lib/dealing/brain";
import { terminalPipeline } from "@/lib/dealing/pipeline";
import { CONVERSATION_STAGES } from "@/lib/dealing/state";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string; leadId: string }> };
const messageInput = z.object({
  message: z.string().trim().min(1).max(8000).optional(),
  body: z.string().trim().min(1).max(8000).optional(),
  productId: z.string().trim().min(1).max(200).optional(),
  requestedDiscountPct: z.number().int().min(0).max(100).default(0),
}).strict().refine(data => Boolean(data.message ?? data.body));

export async function POST(request: Request, context: Context) {
  const { orgslug, leadId } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    const input = messageInput.parse(await request.json());
    const message = input.message ?? input.body!;
    const leadWhere = { id: leadId, workspaceId };
    const [lead, product] = await Promise.all([
      prisma.lead.findUniqueOrThrow({ where: leadWhere }),
      prisma.product.findFirst({
        where: { id: input.productId, workspaceId, active: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    ]);
    if (!product) throw new CatalogError(422, "Pilih produk aktif di workspace.");
    const stage = CONVERSATION_STAGES.find(value => value === lead.stage) ?? "intro";
    const result = await generateDealReply(product, lead.name, stage, message, input.requestedDiscountPct);
    const saved = await prisma.$transaction(async tx => {
      const [latestLead, latestProduct] = await Promise.all([
        tx.lead.findUniqueOrThrow({ where: leadWhere }),
        tx.product.findUniqueOrThrow({ where: { id: product.id, workspaceId, active: true } }),
      ]);
      if (latestLead.updatedAt.getTime() !== lead.updatedAt.getTime() ||
          latestProduct.updatedAt.getTime() !== product.updatedAt.getTime()) {
        throw new CatalogError(409, "Lead atau produk berubah. Ulangi simulasi pesan.");
      }

      const inbound = await tx.conversationMessage.create({
        data: { leadId, body: message, direction: "inbound", intent: result.intent, stage: result.stage },
      });
      const createOffer = !terminalPipeline(latestLead.pipeline) &&
        result.stage !== "end" && result.audit.passed &&
        (result.intent === "close" || result.intent === "objection" || input.requestedDiscountPct > 0);
      const offer = createOffer ? await tx.dealOffer.create({
        data: {
          leadId, productId: product.id, offeredPrice: result.priceCheck.offeredPrice,
          discountPct: result.priceCheck.discountPct, auditorPassed: true,
        },
      }) : null;
      const draft = await tx.outboundDraft.create({
        data: {
          leadId, offerId: offer?.id, body: result.draft.body, aiBody: result.draft.body,
          stage: result.stage, requiresHitl: true, auditorPassed: result.audit.passed,
          auditorNotes: result.audit.notes,
        },
      });
      const updatedLead = await tx.lead.update({
        where: leadWhere,
        data: { stage: result.stage, lastIntent: result.intent, needsReply: result.stage !== "end" },
      });
      return { lead: updatedLead, inbound, draft, offer, audit: result.audit };
    }, { isolationLevel: "Serializable" });
    return Response.json(saved, { status: 201 });
  });
}
