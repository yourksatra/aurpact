import { NextResponse } from "next/server";
import { z } from "zod";
import { authRoute } from "@/lib/auth/handlers";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { AuthError, readAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

const profileInput = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  currentPassword: z.string().min(1).max(256).optional(),
  newPassword: z.string().min(8).max(256).optional(),
}).refine(input => input.name !== undefined || input.newPassword !== undefined)
  .refine(input => Boolean(input.currentPassword) === Boolean(input.newPassword));

export const PATCH = authRoute(async request => {
  const session = await readAccess(request.cookies.get("AP_access")?.value);
  if (!session) throw new AuthError(401, "Silakan masuk kembali.");
  const { name, currentPassword, newPassword } = profileInput.parse(await request.json());
  const id = session.user.id;
  const select = { id: true, name: true, email: true, emailVerifiedAt: true } as const;
  if (!currentPassword || !newPassword) {
    const user = await prisma.user.update({ where: { id }, data: { name }, select });
    return NextResponse.json({ user });
  }

  const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id }, select: { passwordHash: true } });
  if (!await verifyPassword(currentPassword, passwordHash)) throw new AuthError(403, "Kata sandi lama tidak sesuai.");
  const nextHash = await hashPassword(newPassword);
  const user = await prisma.$transaction(async tx => {
    const [updated] = await tx.user.updateManyAndReturn({
      where: { id, passwordHash },
      data: { name, passwordHash: nextHash },
      select,
    });
    if (!updated) throw new AuthError(409, "Kata sandi sudah berubah. Coba lagi.");
    await tx.authSession.updateMany({
      where: { userId: id, id: { not: session.claims.sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.authToken.updateMany({
      where: { userId: id, type: { in: ["password_reset", "magic_login"] }, usedAt: null },
      data: { usedAt: new Date() },
    });
    return updated;
  });
  return NextResponse.json({ user });
});
