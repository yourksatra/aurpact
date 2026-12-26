import { z } from "zod";
import { prisma } from "@/lib/db";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string }> };
const bulkAction = z.object({
  draftIds: z.array(z.string().trim().min(1)).min(1).max(100),
  action: z.enum(["approve", "reject"]),
});

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const { draftIds, action } = bulkAction.parse(await request.json());
    const ids = [...new Set(draftIds)];
    const approve = action === "approve";
    const updated = await prisma.$transaction(async tx => {
      const result = await tx.outboundDraft.updateMany({
        where: { id: { in: ids }, lead: { workspaceId }, status: { in: approve ? ["draft"] : ["draft", "approved"] } },
        data: { status: approve ? "approved" : "rejected", approvedAt: approve ? new Date() : null },
      });
      if (result.count !== ids.length) {
        throw new CatalogError(409, "Periksa kembali pilihan dan status draf.");
      }
      return result.count;
    });
    return Response.json({ updated });
  });
}
