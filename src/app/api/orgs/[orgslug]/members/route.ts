import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string }> };
const memberInput = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  role: z.enum(["admin", "operator", "viewer"]).default("operator"),
  name: z.string().trim().min(1).max(120).optional(),
  password: z.string().min(8).max(256).optional(),
});
const publicUser = { id: true, email: true, name: true } as const;

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: { select: publicUser } },
      orderBy: { createdAt: "asc" },
    });
    return Response.json({ members });
  }, "admin");
}

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async (workspaceId, _, role) => {
    const input = memberInput.parse(await request.json());
    if (input.role === "admin" && role !== "owner") throw new CatalogError(403, "Hanya pemilik dapat menambahkan admin.");
    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const member = await prisma.$transaction(async tx => {
      let user = await tx.user.findUnique({ where: { email: input.email }, select: publicUser });
      if (!user) {
        if (!input.name || !passwordHash) throw new CatalogError(400, "Nama dan kata sandi diperlukan untuk akun baru.");
        user = await tx.user.create({
          data: { email: input.email, name: input.name, passwordHash },
          select: publicUser,
        });
      }
      return tx.workspaceMember.create({
        data: { workspaceId, userId: user.id, role: input.role },
        include: { user: { select: publicUser } },
      });
    });
    return Response.json({ member }, { status: 201 });
  }, "admin");
}
