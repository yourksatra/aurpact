import { prisma } from "@/lib/db";
import { enqueueDraftSend } from "@/lib/dispatch/jobs";
import { canUpdateDraft, draftAction, isEditedDraft } from "@/lib/dealing/outbox";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import type { Prisma } from "@prisma/client";

type Context = { params: Promise<{ orgslug: string; draftId: string }> };
const include = {
  lead: true,
  offer: { include: { product: true } },
  jobs: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
} satisfies Prisma.OutboundDraftInclude;

function presentDraft<T extends { jobs: unknown[]; aiBody: string | null; body: string }>(draft: T) {
  const { jobs, ...rest } = draft;
  return { ...rest, edited: isEditedDraft(draft), job: jobs[0] ?? null };
}

export async function GET(request: Request, context: Context) {
  const { orgslug, draftId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId) => {
    const draft = await prisma.outboundDraft.findUniqueOrThrow({
      where: { id: draftId, lead: { workspaceId } },
      include,
    });
    return Response.json({ draft: presentDraft(draft) });
  });
}

export async function PATCH(request: Request, context: Context) {
  const { orgslug, draftId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, actorUserId) => {
    const input = draftAction.parse(await request.json());
    const result = await prisma.$transaction(async (tx) => {
      const where = { id: draftId, lead: { workspaceId } };
      const current = await tx.outboundDraft.findUniqueOrThrow({ where, include });
      if (!canUpdateDraft(current.status, input.action)) {
        throw new CatalogError(409, "Aksi tidak sesuai dengan status draf.");
      }

      if (input.action === "send") {
        if (!current.lead.contact.trim() || !current.body.trim()) {
          throw new CatalogError(422, "Kontak prospek dan isi draf wajib tersedia.");
        }
        if (current.lead.optedOut) {
          throw new CatalogError(409, "Kontak telah opt-out dan tidak dapat dikirimi pesan lagi.");
        }
        const job = await enqueueDraftSend(tx, {
          workspaceId,
          draftId,
          actorUserId,
        });
        return { draft: current, job };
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
      }
      const updated = await tx.outboundDraft.update({ where, data, include });
      return { draft: updated, job: null };
    }, { isolationLevel: "Serializable" });
    return Response.json({
      draft: presentDraft(result.draft),
      job: result.job,
    });
  });
}
