import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";

export class MockPaymentError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function verifyMockPaymentSignature(body: string, signature: string | null, secret: string) {
  const value = signature?.match(/^sha256=([a-f0-9]{64})$/)?.[1];
  if (!value) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(value, "hex"));
}

interface PaidEvent {
  amount: number;
  currency: string;
}

function issuedPayment(offer: { id: string; offeredPrice: number; paymentUrl: string | null }) {
  if (!offer.paymentUrl) return null;

  let url: URL;
  try {
    url = new URL(offer.paymentUrl);
  } catch {
    return null;
  }
  const currency = url.searchParams.get("currency");
  if (url.origin !== "https://pay.aurpact.local" ||
      url.pathname !== "/checkout/pay_mock_" + offer.id ||
      Number(url.searchParams.get("amount")) !== offer.offeredPrice ||
      !currency || !/^[A-Z]{3}$/.test(currency)) return null;

  return { amount: offer.offeredPrice, currency };
}

export async function settleMockOffer(
  tx: Prisma.TransactionClient,
  offerId: string,
  options: { workspaceId: string } | { event: PaidEvent },
) {
  const offer = await tx.dealOffer.findUnique({
    where: { id: offerId },
    include: { lead: true, product: true },
  });
  if (!offer ||
      offer.lead.workspaceId !== offer.product.workspaceId ||
      ("workspaceId" in options && options.workspaceId !== offer.lead.workspaceId)) {
    throw new MockPaymentError(404, "Penawaran tidak ditemukan.");
  }

  const issued = issuedPayment(offer);
  if (!issued) throw new MockPaymentError(409, "Penawaran belum memiliki tautan pembayaran mock yang valid.");
  if ("event" in options && (issued.amount !== options.event.amount || issued.currency !== options.event.currency)) {
    throw new MockPaymentError(422, "Nilai pembayaran berbeda dari penawaran.");
  }

  if (offer.status === "paid") return offer;
  if (offer.status !== "approved") throw new MockPaymentError(409, "Pembayaran membutuhkan penawaran yang telah disetujui.");

  await tx.lead.update({
    where: { id: offer.leadId },
    data: { pipeline: "won", needsReply: false },
  });
  return tx.dealOffer.update({
    where: { id: offer.id },
    data: { status: "paid" },
    include: { lead: true, product: true },
  });
}
