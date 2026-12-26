import { describe, it } from "node:test";
import assert from "node:assert/strict";

delete process.env.LLM_API_KEY;

const { auditDeal } = await import("../src/lib/dealing/auditor.ts");
const { classifyIntentWithFallback, generateDealReply } = await import("../src/lib/dealing/brain.ts");
const { productSchema, productPatch, offerSchema, simulationSchema } = await import(
  "../src/lib/dealing/catalog.ts"
);

const PRODUCT = {
  name: "Aurpact Growth Plan",
  description: "Paket operasional sales AI untuk tim kecil.",
  basePrice: 2_500_000,
  minPrice: 2_000_000,
  maxDiscountPct: 15,
  currency: "IDR",
  verifiedFacts: ["Onboarding tim dibantu langsung selama 14 hari kerja."],
};

describe("Fact & Price Auditor", () => {
  it("passes when price, discount, and claims match catalog", () => {
    const result = auditDeal(
      PRODUCT,
      10,
      ["Onboarding tim dibantu langsung selama 14 hari kerja.", "Paket operasional sales AI untuk tim kecil."],
      2_250_000
    );
    assert.equal(result.passed, true);
    assert.deepEqual(result.notes, []);
  });

  it("flags unverified claims and price mismatch", () => {
    const unverified = auditDeal(PRODUCT, 0, ["Gratis selamanya untuk semua perusahaan."], 2_500_000);
    assert.equal(unverified.passed, false);
    assert.ok(unverified.notes.some((note) => /Klaim/i.test(note)));

    const wrongPrice = auditDeal(PRODUCT, 0, ["Harga Rp 1.000.000 saja."], 2_500_000);
    assert.equal(wrongPrice.passed, false);
    assert.ok(wrongPrice.notes.some((note) => /Harga/i.test(note)));
  });

  it("fails discount above guardrail or below floor price", () => {
    const overMax = auditDeal(PRODUCT, 20, ["Penawaran diskon 20%."], 2_000_000);
    assert.equal(overMax.passed, false);

    const tight = { ...PRODUCT, minPrice: 2_400_000 };
    const belowFloor = auditDeal(tight, 10, [], 2_250_000);
    assert.equal(belowFloor.passed, false);
  });
});

describe("Hybrid intent + dealing brain (deterministic fallback)", () => {
  it("uses deterministic classifier before LLM", async () => {
    assert.equal(await classifyIntentWithFallback("Berapa harga paketnya?"), "price");
    assert.equal(await classifyIntentWithFallback("STOP jangan hubungi"), "opt_out");
    assert.equal(await classifyIntentWithFallback("zzz tanpa pola"), "other");
  });

  it("generates an audited draft with HITL required", async () => {
    const result = await generateDealReply(
      PRODUCT,
      "Budi",
      "intro",
      "Berapa harga paketnya?",
      0
    );
    assert.equal(result.intent, "price");
    assert.equal(result.stage, "solution");
    assert.equal(result.draft.requiresHitl, true);
    assert.equal(result.priceCheck.allowed, true);
    assert.equal(result.audit.passed, true);
    assert.match(result.draft.body, /Aurpact Growth Plan/);

    const question = await generateDealReply(
      PRODUCT,
      "Sari",
      "intro",
      "Apa saja yang termasuk di dalamnya?",
      0
    );
    assert.equal(question.intent, "question");
    assert.equal(question.audit.passed, true);
    assert.match(question.draft.body, /Onboarding tim dibantu/);
    assert.equal(question.draft.requiresHitl, true);

    const rejected = await generateDealReply(
      PRODUCT,
      "Budi",
      "solution",
      "Mahal, minta diskon 25%",
      25
    );
    assert.equal(rejected.intent, "objection");
    assert.equal(rejected.priceCheck.allowed, false);
    assert.equal(rejected.draft.requiresHitl, true);
    assert.equal(rejected.audit.passed, false);
  });
});

describe("Catalog zod schemas", () => {
  const valid = {
    sku: "GROWTH-01",
    name: "Aurpact Growth Plan",
    description: "Paket operasional sales AI.",
    basePrice: 2_500_000,
    minPrice: 2_000_000,
    maxDiscountPct: 15,
    currency: "IDR",
    active: true,
    verifiedFacts: ["Onboarding 14 hari."],
  };

  it("validates Product create and patch", () => {
    const parsed = productSchema.parse(valid);
    assert.equal(parsed.currency, "IDR");
    assert.equal(parsed.verifiedFacts.length, 1);

    assert.equal(productSchema.safeParse({ ...valid, minPrice: 3_000_000 }).success, false);
    assert.equal(productSchema.safeParse({ ...valid, maxDiscountPct: 101 }).success, false);
    assert.equal(productSchema.safeParse({ ...valid, currency: "idr" }).success, false);
    assert.equal(productSchema.safeParse({ ...valid, basePrice: 0 }).success, false);
    assert.equal(productSchema.safeParse({ ...valid, verifiedFacts: Array(51).fill("fakta") }).success, false);

    const patch = productPatch.parse({ basePrice: 3_000_000 });
    assert.deepEqual(patch, { basePrice: 3_000_000 });
    assert.equal(productPatch.safeParse({ unknown: true }).success, false);
  });

  it("validates DealOffer and simulation payloads with defaults", () => {
    const offer = offerSchema.parse({ productId: "p1" });
    assert.equal(offer.requestedDiscountPct, 0);
    assert.equal(offer.createPaymentLink, false);

    const sim = simulationSchema.parse({ productId: "p1", message: "Halo" });
    assert.equal(sim.persist, false);
    assert.equal(sim.requestedDiscountPct, 0);

    assert.equal(offerSchema.safeParse({ productId: "p1", requestedDiscountPct: 101 }).success, false);
    assert.equal(simulationSchema.safeParse({ productId: "p1", message: "" }).success, false);
  });
});
