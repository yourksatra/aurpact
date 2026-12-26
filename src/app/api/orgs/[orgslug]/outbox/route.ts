import { prisma } from "@/lib/db";
import { draftStatus, getDraftEditStats, isEditedDraft } from "@/lib/dealing/outbox";
import { workspaceApi } from "@/lib/dealing/workspace-api";
import type { Prisma } from "@prisma/client";

type Context = { params: Promise<{ orgslug: string }> };

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const query = new URL(request.url).searchParams;
    const status = draftStatus.optional().parse(query.get("status") ?? undefined);
    const search = query.get("q")?.trim().slice(0, 200);
    const where: Prisma.OutboundDraftWhereInput = { lead: { workspaceId }, status };
    if (search) {
      const contains = { contains: search, mode: "insensitive" as const };
      where.OR = [{ body: contains }, { lead: { name: contains } }, { lead: { contact: contains } }];
    }

    const drafts = await prisma.outboundDraft.findMany({
      where,
      include: { lead: true, offer: { include: { product: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return Response.json({
      drafts: drafts.map(draft => ({ ...draft, edited: isEditedDraft(draft) })),
      total: drafts.length,
      ...getDraftEditStats(drafts),
    });
  });
}
