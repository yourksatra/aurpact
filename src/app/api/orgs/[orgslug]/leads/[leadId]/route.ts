import { prisma } from "@/lib/db";
import { canSetPipeline, leadPatch, terminalPipeline } from "@/lib/dealing/pipeline";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string; leadId: string }> };

export async function GET(request: Request, context: Context) {
  const { orgslug, leadId } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    const lead = await prisma.lead.findUniqueOrThrow({
      where: { id: leadId, workspaceId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        drafts: { orderBy: { createdAt: "desc" } },
        offers: { include: { product: { select: { id: true, name: true, currency: true } } }, orderBy: { createdAt: "desc" } },
        notes: { include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" } },
      },
    });
    return Response.json({ lead });
  });
}

export async function PATCH(request: Request, context: Context) {
  const { orgslug, leadId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, _userId, role) => {
    const data = leadPatch.parse(await request.json());
    if (!Object.keys(data).length) throw new CatalogError(400, "Perubahan lead belum diisi.");
    const where = { id: leadId, workspaceId };
    const lead = await prisma.$transaction(async tx => {
      const previous = await tx.lead.findUniqueOrThrow({ where, select: { pipeline: true } });
      if (data.pipeline && !canSetPipeline(role, previous.pipeline, data.pipeline)) {
        throw new CatalogError(403, "Hanya owner atau admin yang dapat mengubah status won atau lost.");
      }
      return tx.lead.update({ where, data });
    }, { isolationLevel: "Serializable" });
    return Response.json({ lead });
  });
}

export async function DELETE(request: Request, context: Context) {
  const { orgslug, leadId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, _userId, role) => {
    const where = { id: leadId, workspaceId };
    await prisma.$transaction(async tx => {
      const lead = await tx.lead.findUniqueOrThrow({ where, select: { pipeline: true } });
      if (terminalPipeline(lead.pipeline) && role !== "owner" && role !== "admin") {
        throw new CatalogError(403, "Hanya owner atau admin yang dapat menghapus lead won atau lost.");
      }
      await tx.lead.delete({ where });
    }, { isolationLevel: "Serializable" });
    return new Response(null, { status: 204 });
  });
}
