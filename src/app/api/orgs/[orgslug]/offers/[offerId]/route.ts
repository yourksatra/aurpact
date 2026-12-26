import { z } from "zod";
import { prisma } from "@/lib/db";
import { MockPaymentAdapter } from "@/lib/adapters/payment";
import { MockPaymentError, settleMockOffer } from "@/lib/dealing/mock-payment";
import { validateOfferPrice } from "@/lib/dealing/state";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

const offerAction = z.object({
  action: z.enum(["approve", "expire", "regenerate_payment_link", "simulate_payment"]),
});

type Context = { params: Promise<{ orgslug: string; offerId: string }> };

export async function PATCH(request: Request, context: Context) {
  const { orgslug, offerId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, _userId, role) => {
    const { action } = offerAction.parse(await request.json());
    try {
      const offer = await prisma.$transaction(async tx => {
        if (action === "simulate_payment") {
          if (role !== "owner" && role !== "admin") {
            throw new CatalogError(403, "Simulasi pembayaran memerlukan akses pemilik atau admin.");
          }
          return settleMockOffer(tx, offerId, { workspaceId });
        }

        const current = await tx.dealOffer.findUniqueOrThrow({
          where: { id: offerId, lead: { workspaceId }, product: { workspaceId } },
          include: { lead: true, product: true },
        });
        if (action === "expire" && current.status === "expired") return current;
        if (current.status !== "pending" && current.status !== "approved") {
          throw new CatalogError(409, "Status penawaran ini sudah final.");
        }
        if (action === "expire") {
          return tx.dealOffer.update({
            where: { id: offerId },
            data: { status: "expired" },
            include: { lead: true, product: true },
          });
        }

        if (action === "approve" && current.status === "approved" && current.paymentUrl) return current;
        const check = validateOfferPrice(current.product, current.discountPct);
        if (!check.allowed || current.offeredPrice !== check.offeredPrice || !current.product.active) {
          throw new CatalogError(422, "Harga penawaran perlu diperiksa ulang terhadap katalog aktif.");
        }
        const { paymentUrl } = await new MockPaymentAdapter().createPaymentLink({
          offerId,
          amount: current.offeredPrice,
          currency: current.product.currency,
          customerName: current.lead.name,
          description: current.product.name,
        });
        return tx.dealOffer.update({
          where: { id: offerId },
          data: { status: action === "approve" ? "approved" : current.status, paymentUrl },
          include: { lead: true, product: true },
        });
      }, { isolationLevel: "Serializable" });

      return Response.json({ offer });
    } catch (error) {
      if (error instanceof MockPaymentError) throw new CatalogError(error.status, error.message);
      throw error;
    }
  });
}
