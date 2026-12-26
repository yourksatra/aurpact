import { Prisma, type WorkspaceRole } from "@prisma/client";
import { ZodError } from "zod";
import { requireWorkspaceMember, AuthError } from "@/lib/auth/session";
import { isCrossSiteRequest } from "@/lib/auth/csrf";

export class CatalogError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export async function workspaceApi(request: Request, slug: string, handle: (workspaceId: string, userId: string, role: WorkspaceRole) => Promise<Response>, minRole: WorkspaceRole = request.method === "GET" ? "viewer" : "operator") {
  try {
    if (request.method !== "GET" && isCrossSiteRequest(request)) throw new CatalogError(403, "Origin ditolak.");
    const { workspace, user, role } = await requireWorkspaceMember(slug, minRole);
    return await handle(workspace.id, user.id, role);
  } catch (error) {
    if (error instanceof AuthError || error instanceof CatalogError) return Response.json({error: error.message}, {status: error.status});
    if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({error: "Data tidak valid."}, {status: 400});
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return Response.json({error: "Data tidak ditemukan."}, {status: 404});
      if (["P2002", "P2003", "P2034"].includes(error.code)) return Response.json({error: "Perubahan bertentangan dengan data tersimpan."}, {status: 409});
    }
    throw error;
  }
}
