import { NextRequest, NextResponse } from "next/server";
import { Prisma, type AuthTokenType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { hashPassword, verifyPassword } from "./password";
import { hashToken, opaqueToken, signAccessToken, verifyAccessToken } from "./tokens";
import { clearAuthCookies, sessionAge, setSessionCookies } from "./cookies";
import { AuthError, getServerSession, readAccess, requireAuth } from "./session";
import { isCrossSiteRequest } from "./csrf";
import { defaultWorkspaceSlug } from "./redirects";
import { sendAuthEmail, type AuthMailType } from "../mail/mailer.ts";

const email = z.string().trim().email().max(254).toLowerCase();
const password = z.string().min(8).max(256);
const token = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
const reply = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export function authRoute(handler: (req: NextRequest) => Promise<NextResponse>) {
  return async (req: NextRequest) => {
    if (isCrossSiteRequest(req)) return reply({ error: "Asal permintaan ditolak." }, 403);
    try { return await handler(req); }
    catch (e) {
      if (e instanceof z.ZodError || e instanceof SyntaxError) return reply({ error: "Data tidak valid." }, 400);
      if (e instanceof AuthError) return reply({ error: e.message }, e.status);
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return reply({ error: "Alamat email sudah digunakan." }, 409);
      throw e;
    }
  };
}

function expiration() { return new Date(Date.now() + sessionAge * 1000); }

async function startSession(userId: string, db: Prisma.TransactionClient = prisma) {
  const refresh = opaqueToken();
  const session = await db.authSession.create({ data: { userId, refreshHash: hashToken(refresh), expiresAt: expiration() } });
  return { access: await signAccessToken(userId, session.id), refresh };
}

async function issueToken(userId: string, type: AuthTokenType, db: Prisma.TransactionClient = prisma) {
  const raw = opaqueToken();
  await db.authToken.create({ data: { userId, type, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 30 * 60000) } });
  return raw;
}

async function workspaceForUser(userId: string) {
  const membership = await prisma.workspaceMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { workspaceId: true },
  });
  return membership?.workspaceId ?? null;
}

async function deliverAuthMail(input: {
  userId: string;
  email: string;
  name: string;
  type: AuthMailType;
  rawToken: string;
  workspaceId?: string | null;
}) {
  const workspaceId = input.workspaceId ?? await workspaceForUser(input.userId);
  const result = await sendAuthEmail({
    workspaceId,
    to: input.email,
    name: input.name,
    type: input.type,
    token: input.rawToken,
  });
  const exposeDebug = process.env.NODE_ENV !== "production" && result.delivery !== "sent";
  return { delivery: result.delivery, ...(exposeDebug ? { debugToken: input.rawToken } : {}) };
}

async function consume(db: Prisma.TransactionClient, raw: string, type: AuthTokenType) {
  const [item] = await db.authToken.updateManyAndReturn({
    where: { tokenHash: hashToken(raw), type, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() }, select: { userId: true },
  });
  if (!item) throw new AuthError(400, "Tautan tidak valid atau kedaluwarsa.");
  return item.userId;
}

export const signup = authRoute(async req => {
  const data = z.object({ email, password, name: z.string().trim().min(1).max(120) }).parse(await req.json());
  const hash = await hashPassword(data.password);
  const result = await prisma.$transaction(async db => {
    const user = await db.user.create({ data: { email: data.email, name: data.name, passwordHash: hash } });
    const slug = defaultWorkspaceSlug();
    const ws = await db.workspace.upsert({ where: { slug }, update: {}, create: { slug, name: "Aurenco Core" } });
    const claimed = await db.workspace.updateMany({ where: { id: ws.id, ownerId: null }, data: { ownerId: user.id } });
    if (!claimed.count && process.env.SIGNUP_INVITE_ONLY === "true") throw new AuthError(403, "Pendaftaran memerlukan undangan.");
    await db.workspaceMember.create({ data: { workspaceId: ws.id, userId: user.id, role: claimed.count ? "owner" : "operator" } });
    const verifyToken = await issueToken(user.id, "email_verify", db);
    return {
      user,
      workspaceId: ws.id,
      credentials: await startSession(user.id, db),
      verifyToken,
    };
  });
  const mail = await deliverAuthMail({
    userId: result.user.id,
    email: result.user.email,
    name: result.user.name,
    type: "email_verify",
    rawToken: result.verifyToken,
    workspaceId: result.workspaceId,
  });
  const res = reply({ ok: true, ...mail }, 201);
  setSessionCookies(res, result.credentials.access, result.credentials.refresh);
  return res;
});

export const login = authRoute(async req => {
  const data = z.object({ email, password: z.string().min(1).max(256) }).parse(await req.json());
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  if (!user || !await verifyPassword(data.password, user.passwordHash)) throw new AuthError(401, "Email atau kata sandi salah.");
  const credentials = await startSession(user.id);
  const res = reply({ ok: true });
  setSessionCookies(res, credentials.access, credentials.refresh);
  return res;
});

export const logout = authRoute(async req => {
  const raw = req.cookies.get("AP_refresh")?.value;
  const access = req.cookies.get("AP_access")?.value;
  const claims = access && await verifyAccessToken(access);
  await prisma.authSession.updateMany({
    where: { OR: [...(raw ? [{ refreshHash: hashToken(raw) }] : []), ...(claims ? [{ id: claims.sessionId }] : [])] },
    data: { revokedAt: new Date() },
  });
  const res = reply({ ok: true });
  clearAuthCookies(res);
  return res;
});

export const refresh = authRoute(async req => {
  const active = await readAccess(req.cookies.get("AP_access")?.value);
  if (active && active.claims.exp > Date.now() / 1000 + 120) return reply({ ok: true });
  const raw = req.cookies.get("AP_refresh")?.value;
  const rotated = opaqueToken();
  const current = raw ? await prisma.$transaction(async db => {
    const [session] = await db.authSession.updateManyAndReturn({
      where: { refreshHash: hashToken(raw), revokedAt: null, expiresAt: { gt: new Date() } },
      data: { refreshHash: hashToken(rotated), expiresAt: expiration() }, select: { id: true, userId: true },
    });
    return session ? await signAccessToken(session.userId, session.id) : null;
  }) : null;
  if (!current) {
    const res = reply({ error: "Sesi berakhir." }, 401);
    clearAuthCookies(res);
    return res;
  }
  const res = reply({ ok: true });
  setSessionCookies(res, current, rotated);
  return res;
});

export const session = authRoute(async () => {
  const data = await getServerSession();
  return data ? reply(data) : reply({ error: "Silakan masuk." }, 401);
});

function requestToken(type: AuthMailType) {
  return authRoute(async req => {
    const data = z.object({ email }).parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true, email: true, name: true } });
    if (!user) return reply({ ok: true });
    const rawToken = await issueToken(user.id, type);
    const mail = await deliverAuthMail({
      userId: user.id,
      email: user.email,
      name: user.name,
      type,
      rawToken,
    });
    return reply({ ok: true, delivery: mail.delivery, ...(mail.debugToken ? { debugToken: mail.debugToken } : {}) });
  });
}
export const forgot = requestToken("password_reset");
export const requestMagic = requestToken("magic_login");

export const reset = authRoute(async req => {
  const data = z.object({ token, password }).parse(await req.json());
  const passwordHash = await hashPassword(data.password);
  await prisma.$transaction(async db => {
    const userId = await consume(db, data.token, "password_reset");
    await db.user.update({ where: { id: userId }, data: { passwordHash } });
    await db.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await db.authToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
  });
  return reply({ ok: true });
});

export const verifyEmail = authRoute(async req => {
  const data = z.object({ token: token.optional() }).parse(await req.json());
  if (!data.token) {
    const auth = await requireAuth();
    const rawToken = await issueToken(auth.user.id, "email_verify");
    const mail = await deliverAuthMail({
      userId: auth.user.id,
      email: auth.user.email,
      name: auth.user.name,
      type: "email_verify",
      rawToken,
    });
    return reply({ ok: true, delivery: mail.delivery, ...(mail.debugToken ? { debugToken: mail.debugToken } : {}) });
  }
  const raw = data.token;
  await prisma.$transaction(async db => {
    const userId = await consume(db, raw, "email_verify");
    await db.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  });
  return reply({ ok: true });
});

export const redeemMagic = authRoute(async req => {
  const raw = token.parse(req.nextUrl.searchParams.get("token"));
  const credentials = await prisma.$transaction(async db => {
    const userId = await consume(db, raw, "magic_login");
    return startSession(userId, db);
  });
  const res = reply({ ok: true });
  setSessionCookies(res, credentials.access, credentials.refresh);
  return res;
});
