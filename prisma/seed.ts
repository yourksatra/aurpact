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

function mockPaymentUrl(offerId: string, amount: number, currency: string) {
  return `https://pay.aurpact.local/checkout/pay_mock_${offerId}?amount=${amount}&currency=${currency}`;
}

const LEADS = [
  {
    id: "seed-lead-budi",
    name: "Budi Pratama",
    contact: "6281234567001",
    channel: "whatsapp",
    stage: "intro",
    pipeline: "new",
    needsReply: true,
    lastIntent: "price",
  },
  {
    id: "seed-lead-sari",
    name: "Sari Wulandari",
    contact: "sari@jatastudio.id",
    channel: "email",
    stage: "qualify",
    pipeline: "contacted",
    needsReply: true,
    lastIntent: "interested",
  },
  {
    id: "seed-lead-andi",
    name: "Andi Saputra",
    contact: "andi.kopi",
    channel: "ig",
    stage: "needs",
    pipeline: "qualifying",
    needsReply: true,
    lastIntent: "question",
  },
  {
    id: "seed-lead-dewi",
    name: "Dewi Lestari",
    contact: "6281234567004",
    channel: "whatsapp",
    stage: "objection",
    pipeline: "negotiating",
    needsReply: true,
    lastIntent: "objection",
  },
  {
    id: "seed-lead-rina",
    name: "Rina Kartika",
    contact: "rina@nusantararetail.co.id",
    channel: "email",
    stage: "solution",
    pipeline: "proposal_sent",
    needsReply: true,
    lastIntent: "price",
  },
  {
    id: "seed-lead-fajar",
    name: "Fajar Nugroho",
    contact: "6281234567006",
    channel: "whatsapp",
    stage: "close",
    pipeline: "payment_pending",
    needsReply: true,
    lastIntent: "close",
  },
  {
    id: "seed-lead-maya",
    name: "Maya Anggraini",
    contact: "maya@bumiprint.id",
    channel: "whatsapp",
    stage: "close",
    pipeline: "won",
    needsReply: false,
    lastIntent: "close",
  },
  {
    id: "seed-lead-agus",
    name: "Agus Setiawan",
    contact: "mock:agus-setiawan",
    channel: "mock",
    stage: "end",
    pipeline: "lost",
    needsReply: false,
    lastIntent: "opt_out",
  },
] as const;

type SeedMessage = {
  id: string;
  leadId: string;
  direction: "inbound" | "outbound";
  body: string;
  intent?: string;
  stage?: string;
};

const MESSAGES: SeedMessage[] = [
  {
    id: "seed-msg-budi-1",
    leadId: "seed-lead-budi",
    direction: "inbound",
    body: "Pagi, ini Budi dari JATA Studio. Growth Plan berapa harganya untuk satu tim?",
    intent: "price",
    stage: "solution",
  },
  {
    id: "seed-msg-sari-1",
    leadId: "seed-lead-sari",
    direction: "inbound",
    body: "Halo, kami tertarik pakai Aurpact untuk tim sales. Boleh kirim detailnya?",
    intent: "interested",
    stage: "qualify",
  },
  {
    id: "seed-msg-sari-2",
    leadId: "seed-lead-sari",
    direction: "outbound",
    body: "Halo Sari, terima kasih responnya. Growth Plan mencakup 3 akun operator dan 1 akun owner dengan onboarding 14 hari kerja.",
    intent: "interested",
    stage: "qualify",
  },
  {
    id: "seed-msg-andi-1",
    leadId: "seed-lead-andi",
    direction: "inbound",
    body: "Apa saja yang sudah termasuk di paket Growth Plan?",
    intent: "question",
    stage: "needs",
  },
  {
    id: "seed-msg-dewi-1",
    leadId: "seed-lead-dewi",
    direction: "inbound",
    body: "Mahal juga ya, bisa nego diskon 15% untuk Growth Plan?",
    intent: "objection",
    stage: "objection",
  },
  {
    id: "seed-msg-rina-1",
    leadId: "seed-lead-rina",
    direction: "inbound",
    body: "Untuk 2 cabang, minta penawaran Growth Plan dengan diskon 10%.",
    intent: "objection",
    stage: "solution",
  },
  {
    id: "seed-msg-rina-2",
    leadId: "seed-lead-rina",
    direction: "outbound",
    body: "Halo Rina, kami bisa ajukan penawaran Growth Plan di IDR 2.250.000 (diskon 10%). Jika cocok, saya siapkan link pembayarannya.",
    intent: "objection",
    stage: "solution",
  },
  {
    id: "seed-msg-fajar-1",
    leadId: "seed-lead-fajar",
    direction: "inbound",
    body: "Oke deal, kirim link pembayarannya.",
    intent: "close",
    stage: "close",
  },
  {
    id: "seed-msg-fajar-2",
    leadId: "seed-lead-fajar",
    direction: "outbound",
    body: "Siap Fajar, berikut ringkasan pesanan Growth Plan (IDR 2.375.000) beserta link pembayarannya.",
    intent: "close",
    stage: "close",
  },
  {
    id: "seed-msg-maya-1",
    leadId: "seed-lead-maya",
    direction: "inbound",
    body: "Setuju paket Enterprise Setup dengan penawaran 10%, silakan proses.",
    intent: "close",
    stage: "close",
  },
  {
    id: "seed-msg-maya-2",
    leadId: "seed-lead-maya",
    direction: "outbound",
    body: "Terima kasih Maya, pembayaran Enterprise Setup sudah kami terima. Onboarding 30 hari segera dijadwalkan.",
    intent: "close",
    stage: "close",
  },
  {
    id: "seed-msg-agus-1",
    leadId: "seed-lead-agus",
    direction: "inbound",
    body: "STOP, jangan hubungi saya lagi.",
    intent: "opt_out",
    stage: "end",
  },
];

const DRAFTS = [
  {
    id: "seed-draft-budi",
    leadId: "seed-lead-budi",
    offerId: null,
    body: "Halo Budi, paket Aurpact Growth Plan mulai dari IDR 2.500.000. Boleh tahu kebutuhan tim Anda agar kami rekomendasikan opsi yang paling pas?",
    aiBody:
      "Halo Budi, paket Aurpact Growth Plan mulai dari IDR 2.500.000. Boleh tahu kebutuhan tim Anda agar kami rekomendasikan opsi yang paling pas?",
    stage: "solution",
    status: "draft",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-sari",
    leadId: "seed-lead-sari",
    offerId: null,
    body: "Halo Sari, terima kasih responnya. Growth Plan mencakup 3 akun operator dan 1 akun owner, dengan onboarding tim dibantu langsung selama 14 hari kerja. Apakah tim Anda ingin mulai minggu ini?",
    aiBody:
      "Halo Sari, terima kasih responnya. Growth Plan mencakup 3 akun operator dan 1 akun owner, dengan onboarding tim dibantu langsung selama 14 hari kerja.",
    stage: "qualify",
    status: "approved",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-andi",
    leadId: "seed-lead-andi",
    offerId: null,
    body: "Halo Andi, paket Aurpact Growth Plan mencakup 3 akun operator dan 1 akun owner. Integrasi mencakup 1 kanal percakapan dan 1 katalog produk digital.",
    aiBody:
      "Halo Andi, paket Aurpact Growth Plan mencakup 3 akun operator dan 1 akun owner. Integrasi mencakup 1 kanal percakapan dan 1 katalog produk digital.",
    stage: "needs",
    status: "draft",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-dewi",
    leadId: "seed-lead-dewi",
    offerId: null,
    body: "Halo Dewi, untuk Growth Plan kami bisa ajukan penawaran IDR 2.125.000 (diskon 15%). Jika cocok, saya siapkan link pembayarannya.",
    aiBody:
      "Halo Dewi, untuk Growth Plan kami bisa ajukan penawaran IDR 2.125.000 (diskon 15%). Jika cocok, saya siapkan link pembayarannya.",
    stage: "objection",
    status: "rejected",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-rina",
    leadId: "seed-lead-rina",
    offerId: "seed-offer-rina",
    body: "Halo Rina, kami bisa ajukan penawaran Growth Plan di IDR 2.250.000 (diskon 10%). Link pembayaran sudah kami siapkan bila cocok.",
    aiBody:
      "Halo Rina, kami bisa ajukan penawaran Growth Plan di IDR 2.250.000 (diskon 10%). Jika cocok, saya siapkan link pembayarannya.",
    stage: "solution",
    status: "approved",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-fajar",
    leadId: "seed-lead-fajar",
    offerId: "seed-offer-fajar",
    body: "Siap Fajar, berikut ringkasan pesanan Growth Plan (IDR 2.375.000) beserta link pembayarannya.",
    aiBody:
      "Siap Fajar, berikut ringkasan pesanan Growth Plan (IDR 2.375.000) beserta link pembayarannya.",
    stage: "close",
    status: "sent",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-maya",
    leadId: "seed-lead-maya",
    offerId: "seed-offer-maya",
    body: "Terima kasih Maya, pembayaran Enterprise Setup sudah kami terima. Onboarding 30 hari segera dijadwalkan.",
    aiBody:
      "Terima kasih Maya, pembayaran Enterprise Setup sudah kami terima. Onboarding 30 hari segera dijadwalkan.",
    stage: "close",
    status: "sent",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: true,
  },
  {
    id: "seed-draft-agus",
    leadId: "seed-lead-agus",
    offerId: null,
    body: "Baik Agus, terima kasih waktunya. Kami hentikan pesan untuk kontak ini.",
    aiBody:
      "Baik Agus, terima kasih waktunya. Kami hentikan pesan untuk kontak ini.",
    stage: "end",
    status: "rejected",
    auditorPassed: true,
    auditorNotes: [],
    requiresHitl: false,
  },
];

const OFFERS = [
  {
    id: "seed-offer-dewi",
    leadId: "seed-lead-dewi",
    productSku: "GROWTH-01",
    offeredPrice: 2_125_000,
    discountPct: 15,
    status: "pending",
    paymentUrl: null,
  },
  {
    id: "seed-offer-rina",
    leadId: "seed-lead-rina",
    productSku: "GROWTH-01",
    offeredPrice: 2_250_000,
    discountPct: 10,
    status: "approved",
    paymentUrl: mockPaymentUrl("seed-offer-rina", 2_250_000, "IDR"),
  },
  {
    id: "seed-offer-fajar",
    leadId: "seed-lead-fajar",
    productSku: "GROWTH-01",
    offeredPrice: 2_375_000,
    discountPct: 5,
    status: "approved",
    paymentUrl: mockPaymentUrl("seed-offer-fajar", 2_375_000, "IDR"),
  },
  {
    id: "seed-offer-maya",
    leadId: "seed-lead-maya",
    productSku: "ENTERPRISE-01",
    offeredPrice: 10_800_000,
    discountPct: 10,
    status: "paid",
    paymentUrl: mockPaymentUrl("seed-offer-maya", 10_800_000, "IDR"),
  },
];

const NOTES = [
  {
    id: "seed-note-budi",
    leadId: "seed-lead-budi",
    body: "Prospek minta harga untuk satu tim. Draf pertama belum dikirim, tunggu persetujuan owner.",
  },
  {
    id: "seed-note-rina",
    leadId: "seed-lead-rina",
    body: "Penawaran 10% sudah disetujui. Link pembayaran siap dikirim setelah konfirmasi jadwal onboarding.",
  },
  {
    id: "seed-note-fajar",
    leadId: "seed-lead-fajar",
    body: "Menunggu pembayaran Growth Plan. Ingatkan H+1 bila link belum dibuka.",
  },
  {
    id: "seed-note-maya",
    leadId: "seed-lead-maya",
    body: "Pembayaran terverifikasi lewat mock webhook. Lead otomatis lock di tahap won.",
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
    update: {
      ownerId: owner.id,
      name: "Aurenco Core",
      currency: "IDR",
      pacingPerHour: 20,
      quietHoursStart: 21,
      quietHoursEnd: 8,
      autoApproveLowRisk: false,
    },
    create: {
      slug: SLUG,
      name: "Aurenco Core",
      ownerId: owner.id,
      currency: "IDR",
      pacingPerHour: 20,
      quietHoursStart: 21,
      quietHoursEnd: 8,
      autoApproveLowRisk: false,
    },
  });

  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: owner.id } },
    update: { role: "owner" },
    create: { workspaceId: workspace.id, userId: owner.id, role: "owner" },
  });

  const productsBySku = new Map<string, { id: string }>();
  for (const product of PRODUCTS) {
    const saved = await prisma.product.upsert({
      where: { workspaceId_sku: { workspaceId: workspace.id, sku: product.sku } },
      update: { ...product, verifiedFacts: [...product.verifiedFacts], createdById: owner.id },
      create: {
        ...product,
        verifiedFacts: [...product.verifiedFacts],
        workspaceId: workspace.id,
        createdById: owner.id,
      },
      select: { id: true },
    });
    productsBySku.set(product.sku, saved);
  }

  for (const lead of LEADS) {
    await prisma.lead.upsert({
      where: { id: lead.id },
      update: {
        workspaceId: workspace.id,
        name: lead.name,
        contact: lead.contact,
        channel: lead.channel,
        stage: lead.stage,
        pipeline: lead.pipeline,
        needsReply: lead.needsReply,
        lastIntent: lead.lastIntent,
      },
      create: {
        id: lead.id,
        workspaceId: workspace.id,
        name: lead.name,
        contact: lead.contact,
        channel: lead.channel,
        stage: lead.stage,
        pipeline: lead.pipeline,
        needsReply: lead.needsReply,
        lastIntent: lead.lastIntent,
      },
    });
  }

  for (const message of MESSAGES) {
    await prisma.conversationMessage.upsert({
      where: { id: message.id },
      update: {
        leadId: message.leadId,
        direction: message.direction,
        body: message.body,
        intent: message.intent,
        stage: message.stage,
      },
      create: {
        id: message.id,
        leadId: message.leadId,
        direction: message.direction,
        body: message.body,
        intent: message.intent,
        stage: message.stage,
      },
    });
  }

  for (const offer of OFFERS) {
    const product = productsBySku.get(offer.productSku);
    if (!product) throw new Error(`Produk seed ${offer.productSku} tidak ditemukan.`);
    await prisma.dealOffer.upsert({
      where: { id: offer.id },
      update: {
        leadId: offer.leadId,
        productId: product.id,
        offeredPrice: offer.offeredPrice,
        discountPct: offer.discountPct,
        status: offer.status,
        paymentUrl: offer.paymentUrl,
        auditorPassed: true,
      },
      create: {
        id: offer.id,
        leadId: offer.leadId,
        productId: product.id,
        offeredPrice: offer.offeredPrice,
        discountPct: offer.discountPct,
        status: offer.status,
        paymentUrl: offer.paymentUrl,
        auditorPassed: true,
      },
    });
  }

  for (const draft of DRAFTS) {
    const data = {
      leadId: draft.leadId,
      offerId: draft.offerId,
      body: draft.body,
      aiBody: draft.aiBody,
      stage: draft.stage,
      status: draft.status,
      auditorPassed: draft.auditorPassed,
      auditorNotes: draft.auditorNotes,
      requiresHitl: draft.requiresHitl,
      approvedAt:
        draft.status === "approved" || draft.status === "sent" ? new Date() : null,
      sentAt: draft.status === "sent" ? new Date() : null,
    };
    await prisma.outboundDraft.upsert({
      where: { id: draft.id },
      update: data,
      create: { id: draft.id, ...data },
    });
  }

  for (const note of NOTES) {
    await prisma.leadNote.upsert({
      where: { id: note.id },
      update: { leadId: note.leadId, authorId: owner.id, body: note.body },
      create: { id: note.id, leadId: note.leadId, authorId: owner.id, body: note.body },
    });
  }

  console.log(
    `Seed selesai: workspace ${workspace.slug}, owner ${owner.email}, ${PRODUCTS.length} produk, ${LEADS.length} lead, ${MESSAGES.length} pesan, ${DRAFTS.length} draf, ${OFFERS.length} penawaran, ${NOTES.length} catatan.`
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
