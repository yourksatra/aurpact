import { NextResponse } from "next/server";
import { MockPaymentAdapter } from "@/lib/adapters/payment";
import {
  buildSimulatorDraft,
  classifyIntent,
  nextConversationStage,
  type ConversationStage,
  type ProductGuardrail,
} from "@/lib/dealing/state";

const DEFAULT_PRODUCT: ProductGuardrail = {
  name: "Aurpact Growth Plan",
  basePrice: 2_500_000,
  minPrice: 2_000_000,
  maxDiscountPct: 15,
  currency: "IDR",
};

export async function POST(req: Request) {
  let payload: {
    leadName?: string;
    message?: string;
    currentStage?: ConversationStage;
    requestedDiscountPct?: number;
  };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const message = (payload.message ?? "").trim();
  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  const leadName = (payload.leadName ?? "Prospek").trim() || "Prospek";
  const currentStage = payload.currentStage ?? "intro";
  const intent = classifyIntent(message);
  const nextStage = nextConversationStage(currentStage, intent);

  let paymentUrl: string | undefined;
  if (intent === "close") {
    const payment = new MockPaymentAdapter();
    const res = await payment.createPaymentLink({
      offerId: `sim_${Date.now()}`,
      amount: DEFAULT_PRODUCT.basePrice,
      currency: DEFAULT_PRODUCT.currency,
      customerName: leadName,
      description: DEFAULT_PRODUCT.name,
    });
    paymentUrl = res.paymentUrl;
  }

  const draft = buildSimulatorDraft({
    leadName,
    intent,
    stage: nextStage,
    product: DEFAULT_PRODUCT,
    requestedDiscountPct: Number(payload.requestedDiscountPct ?? 0),
    paymentUrl,
  });

  return NextResponse.json({
    leadName,
    intent,
    previousStage: currentStage,
    nextStage,
    draft,
    product: DEFAULT_PRODUCT,
  });
}
