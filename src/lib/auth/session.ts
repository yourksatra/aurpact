import { cookies } from "next/headers";
import type { WorkspaceRole } from "@prisma/client";
import { prisma } from "../db";
import { verifyAccessToken } from "./tokens";
import { defaultWorkspaceSlug } from "./redirects";

const rank = { owner: 3, admin: 2, operator: 1, viewer: 0 };

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function readAccess(token?: string) {
  const claims = token && await verifyAccessToken(token);
  if (!claims) return null;
  const session = await prisma.authSession.findFirst({
    where: { id: claims.sessionId, userId: claims.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { user: { select: {
      id: true, name: true, email: true, emailVerifiedAt: true,
      memberships: { select: { role: true, workspace: { select: { id: true, name: true, slug: true } } } },
    } } },
  });
  if (!session) return null;
  const { memberships, ...user } = session.user;
  return { claims, user, workspaces: memberships.map(m => ({ ...m.workspace, role: m.role })) };
}

export async function getServerSession() {
  const jar = await cookies();
  const data = await readAccess(jar.get("AP_access")?.value);
  if (!data) return null;
  const { user, workspaces } = data;
  const slug = jar.get("AP_org")?.value || defaultWorkspaceSlug();
  return { user, workspaces, currentWorkspace: workspaces.find(w => w.slug === slug) ?? workspaces[0] ?? null };
}

export async function requireAuth() {
  const session = await getServerSession();
  if (!session) throw new AuthError(401, "Silakan masuk kembali.");
  return session;
}

export async function requireWorkspaceMember(orgslug: string, minRole: WorkspaceRole = "viewer") {
  const { user, workspaces } = await requireAuth();
  const workspace = workspaces.find(w => w.slug === orgslug);
  if (!workspace || rank[workspace.role] < rank[minRole]) throw new AuthError(403, "Akses workspace ditolak.");
  return { workspace, user, role: workspace.role };
}
