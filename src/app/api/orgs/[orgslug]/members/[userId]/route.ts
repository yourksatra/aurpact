import { z } from "zod";
import { prisma } from "@/lib/db";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string; userId: string }> };
const roleInput = z.object({ role: z.enum(["admin", "operator", "viewer"]) });

async function manageMember(request: Request, context: Context) {
  const { orgslug, userId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, actorId, role) => {
    if (actorId === userId) throw new CatalogError(403, "Perubahan anggota sendiri tidak diizinkan.");
    const input = request.method === "PATCH" ? roleInput.parse(await request.json()) : null;
    const member = await prisma.$transaction(async tx => {
      const where = { workspaceId_userId: { workspaceId, userId } };
      const current = await tx.workspaceMember.findUniqueOrThrow({ where });
      if (current.role === "owner" || (role !== "owner" && (current.role === "admin" || input?.role === "admin"))) {
        throw new CatalogError(403, "Perubahan peran tersebut tidak diizinkan.");
      }
      return input
        ? tx.workspaceMember.update({ where, data: input, include: { user: { select: { id: true, name: true, email: true } } } })
        : tx.workspaceMember.delete({ where });
    }, { isolationLevel: "Serializable" });
    return Response.json(input ? { member } : { ok: true });
  }, "admin");
}

export { manageMember as PATCH, manageMember as DELETE };
