export const CONVERSATION_STAGES = [
  "intro",
  "qualify",
  "value",
  "needs",
  "solution",
  "objection",
  "close",
  "end",
] as const;

export type ConversationStage = (typeof CONVERSATION_STAGES)[number];

export const PIPELINE_STAGES = [
  "new",
  "contacted",
  "qualifying",
  "negotiating",
  "proposal_sent",
  "payment_pending",
  "won",
  "lost",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export type ReplyIntent =
  | "opt_out"
  | "interested"
  | "price"
  | "objection"
  | "close"
  | "not_now"
  | "question"
  | "other";

export interface ProductGuardrail {
  name: string;
  basePrice: number;
  minPrice: number;
  maxDiscountPct: number;
  currency: string;
}

export interface PriceCheckResult {
  allowed: boolean;
  offeredPrice: number;
  discountPct: number;
  reason?: string;
}

const INTENT_RULES: { intent: ReplyIntent; patterns: RegExp[] }[] = [
  {
    intent: "opt_out",
    patterns: [/\bstop\b/i, /\bunsubscribe\b/i, /\bberhenti\b/i, /\bjangan\s+hubungi\b/i],
  },
  {
    intent: "close",
    patterns: [
      /\b(deal|setuju|oke\s+ambil|jadi\s+ambil|kirim\s+(invoice|link\s+bayar|payment)|mau\s+bayar|checkout)\b/i,
    ],
  },
  {
    intent: "objection",
    patterns: [
      /\b(mahal|kemahalan|diskon|nego|kurang(in)?|budget\s+(terbatas|kurang)|sudah\s+(ada|pakai))\b/i,
    ],
  },
  {
    intent: "price",
    patterns: [/\b(harga|biaya|tarif|paket|berapa|pricelist|price|cost)\b/i],
  },
  {
    intent: "interested",
    patterns: [/\b(tertarik|minat|boleh|mau\s+tahu|kirim\s+detail|jelaskan|interested)\b/i],
  },
  {
    intent: "not_now",
    patterns: [/\b(nanti|bulan\s+depan|minggu\s+depan|sibuk|not\s+now)\b/i],
  },
  {
    intent: "question",
    patterns: [/\?/, /\b(apa|bagaimana|gimana|apakah|bisa\s+untuk)\b/i],
  },
];

// ponytail: deterministic Indonesian/English rules for Phase 0; add LLM fallback in Phase 1
export function classifyIntent(text: string): ReplyIntent {
  const clean = text.trim();
  if (!clean) return "other";
  for (const rule of INTENT_RULES) {
    if (rule.patterns.some((p) => p.test(clean))) {
      return rule.intent;
    }
  }
  return "other";
}

export function nextConversationStage(
  current: ConversationStage,
  intent: ReplyIntent
): ConversationStage {
  if (intent === "opt_out" || intent === "not_now") return "end";
  if (intent === "close") return "close";
  if (intent === "objection") return "objection";
  if (intent === "price") return current === "intro" ? "solution" : maxStage(current, "solution");
  if (intent === "interested") return maxStage(current, "qualify");
  if (intent === "question") return maxStage(current, "needs");
  return current;
}

function maxStage(a: ConversationStage, b: ConversationStage): ConversationStage {
  return CONVERSATION_STAGES.indexOf(a) >= CONVERSATION_STAGES.indexOf(b) ? a : b;
}

export function validateOfferPrice(
  product: ProductGuardrail,
  requestedDiscountPct: number
): PriceCheckResult {
  if (!Number.isFinite(requestedDiscountPct) || requestedDiscountPct < 0) {
    return {
      allowed: false,
      offeredPrice: product.basePrice,
      discountPct: 0,
      reason: "Diskon tidak valid (negatif atau bukan angka).",
    };
  }
  if (requestedDiscountPct > product.maxDiscountPct) {
    return {
      allowed: false,
      offeredPrice: product.basePrice,
      discountPct: requestedDiscountPct,
      reason: `Diskon ${requestedDiscountPct}% melebihi batas maksimal ${product.maxDiscountPct}%.`,
    };
  }
  const offeredPrice = Math.round(product.basePrice * (1 - requestedDiscountPct / 100));
  if (offeredPrice < product.minPrice) {
    return {
      allowed: false,
      offeredPrice,
      discountPct: requestedDiscountPct,
      reason: `Harga hasil diskon (${offeredPrice}) di bawah batas minimum (${product.minPrice}).`,
    };
  }
  return {
    allowed: true,
    offeredPrice,
    discountPct: requestedDiscountPct,
  };
}

export function buildSimulatorDraft(params: {
  leadName: string;
  intent: ReplyIntent;
  stage: ConversationStage;
  product: ProductGuardrail;
  requestedDiscountPct?: number;
  paymentUrl?: string;
}): { body: string; requiresHitl: boolean; priceCheck?: PriceCheckResult } {
  const { leadName, intent, product, requestedDiscountPct = 0, paymentUrl } = params;
  const priceFmt = new Intl.NumberFormat("id-ID").format(product.basePrice);

  if (intent === "opt_out") {
    return {
      body: `Baik ${leadName}, terima kasih waktunya. Kami hentikan pesan untuk kontak ini.`,
      requiresHitl: false,
    };
  }

  if (intent === "objection" || requestedDiscountPct > 0) {
    const check = validateOfferPrice(product, requestedDiscountPct);
    if (!check.allowed) {
      return {
        body: `Halo ${leadName}, untuk ${product.name} harga standar ${product.currency} ${priceFmt}. Permintaan diskon ${requestedDiscountPct}% di luar batas otomatis — perlu konfirmasi owner terlebih dahulu.`,
        requiresHitl: true,
        priceCheck: check,
      };
    }
    const offeredFmt = new Intl.NumberFormat("id-ID").format(check.offeredPrice);
    return {
      body: `Halo ${leadName}, kami bisa ajukan penawaran ${product.name} di ${product.currency} ${offeredFmt} (diskon ${check.discountPct}%). Jika cocok, saya siapkan link pembayarannya.`,
      requiresHitl: true,
      priceCheck: check,
    };
  }

  if (intent === "close") {
    const urlPart = paymentUrl ? `\nLink pembayaran: ${paymentUrl}` : "";
    return {
      body: `Siap ${leadName}, berikut ringkasan pesanan ${product.name} (${product.currency} ${priceFmt}).${urlPart}`,
      requiresHitl: true,
    };
  }

  if (intent === "price") {
    return {
      body: `Halo ${leadName}, paket ${product.name} mulai dari ${product.currency} ${priceFmt}. Boleh tahu kebutuhan tim Anda agar kami rekomendasikan opsi yang paling pas?`,
      requiresHitl: true,
    };
  }

  return {
    body: `Halo ${leadName}, terima kasih responnya. Boleh ceritakan sedikit kendala utama yang sedang ingin diselesaikan saat ini?`,
    requiresHitl: true,
  };
}
