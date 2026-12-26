import { prisma } from "@/lib/db";
import { MockChannelAdapter } from "@/lib/adapters/channel";
import { canUpdateDraft, draftAction, isEditedDraft } from "@/lib/dealing/outbox";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import type { Prisma } from "@prisma/client";

type Context = { params: Promise<{ orgslug: string; draftId: string }> };
const include = { lead: true, offer: { include: { product: true } } } as const;

export async function GET(request: Request, context: Context) {
  const { orgslug, draftId } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    const draft = await prisma.outboundDraft.findUniqueOrThrow({
      where: { id: draftId, lead: { workspaceId } }, include,
    });
    return Response.json({ draft: { ...draft, edited: isEditedDraft(draft) } });
  });
}

export async function PATCH(request: Request, context: Context) {
  const { orgslug, draftId } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    const input = draftAction.parse(await request.json());
    const draft = await prisma.$transaction(async tx => {
      const where = { id: draftId, lead: { workspaceId } };
      const current = await tx.outboundDraft.findUniqueOrThrow({ where, include });
      if (!canUpdateDraft(current.status, input.action)) {
        throw new CatalogError(409, "Aksi tidak sesuai dengan status draf.");
      }

      let data: Prisma.OutboundDraftUpdateInput;
      switch (input.action) {
        case "edit":
          data = { body: input.body, status: "draft", approvedAt: null };
          break;
        case "approve":
          data = { status: "approved", approvedAt: new Date() };
          break;
        case "reject":
          data = { status: "rejected", approvedAt: null };
          break;
        case "send": {
          if (!current.lead.contact.trim() || !current.body.trim()) {
            throw new CatalogError(422, "Kontak prospek dan isi draf wajib tersedia.");
          }
          // The mock has no external side effect. A live adapter needs a durable
          // dispatch queue with an idempotency key before it can replace this call.
          const result = await new MockChannelAdapter().send({
            to: current.lead.contact,
            body: current.body,
            metadata: { draftId },
          });
          const sentAt = new Date(result.sentAt);
          await tx.conversationMessage.create({
            data: { leadId: current.leadId, body: current.body, stage: current.stage, direction: "outbound", createdAt: sentAt },
          });
          data = { status: "sent", sentAt };
          break;
        }
      }
      return tx.outboundDraft.update({ where, data, include });
    }, { isolationLevel: "Serializable" });
    return Response.json({ draft: { ...draft, edited: isEditedDraft(draft) } });
  });
}
