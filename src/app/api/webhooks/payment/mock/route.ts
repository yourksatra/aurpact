import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { MockPaymentError, settleMockOffer, verifyMockPaymentSignature } from "@/lib/dealing/mock-payment";

const paidEvent = z.object({
  offerId: z.string().min(1).max(128),
  status: z.literal("paid"),
  amount: z.number().int().positive(),
  currency: z.string().regex(/^[A-Z]{3}$/),
});

export async function POST(request: Request) {
  const secret = process.env.MOCK_PAYMENT_WEBHOOK_SECRET;
  if (!secret || secret.length < 32) {
    return Response.json({ error: "Webhook pembayaran mock belum dikonfigurasi." }, { status: 503 });
  }

  const body = await request.text();
  if (!verifyMockPaymentSignature(body, request.headers.get("x-aurpact-signature"), secret)) {
    return Response.json({ error: "Tanda tangan webhook tidak valid." }, { status: 401 });
  }

  try {
    const event = paidEvent.parse(JSON.parse(body));
    const offer = await prisma.$transaction(
      tx => settleMockOffer(tx, event.offerId, { event }),
      { isolationLevel: "Serializable" },
    );
    return Response.json({ offerId: offer.id, status: offer.status });
  } catch (error) {
    if (error instanceof MockPaymentError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof SyntaxError || error instanceof z.ZodError) {
      return Response.json({ error: "Data pembayaran tidak valid." }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return Response.json({ error: "Pembayaran sedang diperbarui. Coba lagi." }, { status: 409 });
    }
    throw error;
  }
}
