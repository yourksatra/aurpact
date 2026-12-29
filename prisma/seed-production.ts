import { existsSync } from "node:fs";
import { hashPassword } from "../src/lib/auth/password.ts";

// Production seed: hanya workspace + akun owner dari environment.
// Tidak ada password default, produk demo, atau lead sampel.
for (const file of [".env", ".env.local"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const DEMO_DEFAULT_PASSWORD = "AurpactOwner2026!";

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} wajib diisi untuk seed produksi.`);
  }
  return value;
}

function validatePassword(email: string, password: string) {
  if (password === DEMO_DEFAULT_PASSWORD) {
    throw new Error("SEED_OWNER_PASSWORD tidak boleh memakai password demo.");
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error("SEED_OWNER_PASSWORD harus 12–128 karakter.");
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("SEED_OWNER_PASSWORD harus memuat huruf kecil, huruf besar, dan angka.");
  }
  const localPart = email.split("@")[0]?.toLowerCase();
  if (localPart && localPart.length >= 4 && password.toLowerCase().includes(localPart)) {
    throw new Error("SEED_OWNER_PASSWORD tidak boleh memuat bagian lokal email owner.");
  }
  return password;
}

async function main() {
  const slug = process.env.DEFAULT_WORKSPACE_SLUG?.trim() || "aurenco-core";
  const workspaceName = process.env.SEED_WORKSPACE_NAME?.trim() || "Aurenco Core";
  const email = required("SEED_OWNER_EMAIL").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("SEED_OWNER_EMAIL tidak valid.");
  }
  const password = validatePassword(email, required("SEED_OWNER_PASSWORD"));
  const ownerName = process.env.SEED_OWNER_NAME?.trim() || "Owner";
  const resetPassword = process.env.SEED_OWNER_RESET_PASSWORD === "true";

  const { prisma } = await import("../src/lib/db.ts");
  try {
    const passwordHash = await hashPassword(password);
    const result = await prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.upsert({
        where: { slug },
        create: { slug, name: workspaceName, currency: "IDR" },
        update: {},
        select: { id: true, slug: true, ownerId: true },
      });

      const existing = await tx.user.findUnique({
        where: { email },
        select: { id: true, emailVerifiedAt: true },
      });

      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: {
              name: ownerName,
              emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
              ...(resetPassword ? { passwordHash } : {}),
            },
            select: { id: true },
          })
        : await tx.user.create({
            data: {
              email,
              name: ownerName,
              passwordHash,
              emailVerifiedAt: new Date(),
            },
            select: { id: true },
          });

      await tx.workspaceMember.upsert({
        where: { workspaceId_userId: { workspaceId: workspace.id, userId: user.id } },
        create: { workspaceId: workspace.id, userId: user.id, role: "owner" },
        update: { role: "owner" },
      });

      if (!workspace.ownerId) {
        await tx.workspace.update({
          where: { id: workspace.id },
          data: { ownerId: user.id },
        });
      }

      return {
        workspaceSlug: workspace.slug,
        ownerEmail: email,
        createdUser: !existing,
        passwordReset: Boolean(existing && resetPassword),
      };
    });

    console.log(
      `Seed produksi selesai: workspace=${result.workspaceSlug} owner=${result.ownerEmail} ` +
        `userBaru=${result.createdUser} resetPassword=${result.passwordReset}`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seed produksi gagal.");
  process.exit(1);
});
