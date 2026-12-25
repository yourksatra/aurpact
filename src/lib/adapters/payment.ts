export interface PaymentLinkRequest {
  offerId: string;
  amount: number;
  currency: string;
  customerName: string;
  description: string;
}

export interface PaymentLinkResult {
  paymentUrl: string;
  externalId: string;
}

export interface PaymentAdapter {
  readonly name: string;
  createPaymentLink(req: PaymentLinkRequest): Promise<PaymentLinkResult>;
}

// ponytail: deterministic mock link for Phase 0; replace with Midtrans/Xendit/Stripe in Phase 3
export class MockPaymentAdapter implements PaymentAdapter {
  readonly name = "mock";

  async createPaymentLink(req: PaymentLinkRequest): Promise<PaymentLinkResult> {
    if (!Number.isInteger(req.amount) || req.amount <= 0) {
      throw new Error("Payment amount must be a positive integer");
    }
    const externalId = `pay_mock_${req.offerId}`;
    return {
      externalId,
      paymentUrl: `https://pay.aurpact.local/checkout/${externalId}?amount=${req.amount}&currency=${req.currency}`,
    };
  }
}
