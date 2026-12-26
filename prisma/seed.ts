import { existsSync } from "node:fs";
import { hashPassword } from "../src/lib/auth/password.ts";

for (const file of [".env", ".env.local"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const { prisma } = await import("../src/lib/db.ts");

const SLUG = process.env.DEFAULT_WORKSPACE_SLUG || "aurenco-core";
const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || "owner@aurpact.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD || "AurpactOwner2026!";

const PRODUCTS = [
  {
    sku: "GROWTH-01",
    name: "Aurpact Growth Plan",
    description:
      "Paket operasional sales AI untuk tim kecil: katalog produk terkunci guardrail, simulator dealing, dan Approval Outbox untuk owner.",
    basePrice: 2_500_000,
    minPrice: 2_000_000,
    maxDiscountPct: 15,
    currency: "IDR",
    active: true,
    verifiedFacts: [
      "Paket Aurpact Growth Plan mencakup 3 akun operator dan 1 akun owner.",
      "Onboarding tim dibantu langsung selama 14 hari kerja.",
      "Integrasi mencakup 1 kanal percakapan dan 1 katalog produk digital.",
    ],
  },
  {
    sku: "ENTERPRISE-01",
    name: "Aurpact Enterprise Setup",
    description:
      "Implementasi Aurpact untuk organisasi multi-tim: katalog produk tanpa batas praktis, guardrail harga per SKU, dan pendampingan migrasi data.",
    basePrice: 12_000_000,
    minPrice: 9_000_000,
    maxDiscountPct: 10,
    currency: "IDR",
    active: true,
    verifiedFacts: [
      "Paket Aurpact Enterprise Setup mencakup 20 akun operator dan 5 akun admin.",
      "Pendampingan migrasi katalog produk berjalan selama 30 hari kalender.",
      "Laporan audit bulanan guardrail harga dikirim ke owner workspace.",
    ],
  },
] as const;

async function main() {
  const passwordHash = await hashPassword(OWNER_PASSWORD);

  const owner = await prisma.user.upsert({
    where: { email: OWNER_EMAIL },
    update: { name: "Owner Aurenco" },
    create: {
      email: OWNER_EMAIL,
      name: "Owner Aurenco",
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: SLUG },
    update: { ownerId: owner.id },
    create: { slug: SLUG, name: "Aurenco Core", ownerId: owner.id },
  });

  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: owner.id } },
    update: { role: "owner" },
    create: { workspaceId: workspace.id, userId: owner.id, role: "owner" },
  });

  for (const product of PRODUCTS) {
    await prisma.product.upsert({
      where: { workspaceId_sku: { workspaceId: workspace.id, sku: product.sku } },
      update: { ...product, verifiedFacts: [...product.verifiedFacts], createdById: owner.id },
      create: { ...product, verifiedFacts: [...product.verifiedFacts], workspaceId: workspace.id, createdById: owner.id },
    });
  }

  console.log(
    `Seed selesai: workspace ${workspace.slug}, owner ${owner.email}, ${PRODUCTS.length} produk.`
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
