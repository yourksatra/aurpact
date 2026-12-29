import { prisma } from "@/lib/db";
import { MockPaymentAdapter } from "@/lib/adapters/payment";
import { offerSchema } from "@/lib/dealing/catalog";
import { resolveLead } from "@/lib/dealing/leads";
import { validateOfferPrice } from "@/lib/dealing/state";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{orgslug: string}> };

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const offers = await prisma.dealOffer.findMany({
      where: {product: {workspaceId}, lead: {workspaceId}},
      include: {
        product: true,
        lead: true,
        invoices: {
          where: {status: {not: "void"}},
          orderBy: [{createdAt: "desc"}, {id: "desc"}],
          take: 1,
          select: {id: true, number: true, status: true},
        },
      },
      orderBy: {createdAt: "desc"},
    });
    return Response.json({offers});
  });
}

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const input = offerSchema.parse(await request.json());
    const offer = await prisma.$transaction(async tx => {
      const product = await tx.product.findUniqueOrThrow({where: {id: input.productId, workspaceId, active: true}});
      const check = validateOfferPrice(product, input.requestedDiscountPct);
      if (!check.allowed) throw new CatalogError(422, check.reason!);
      const lead = await resolveLead(tx, workspaceId, input.leadId, input.leadName);
      const created = await tx.dealOffer.create({data: {
        productId: product.id, leadId: lead.id, offeredPrice: check.offeredPrice, discountPct: check.discountPct, auditorPassed: true,
      }});
      if (!input.createPaymentLink) return created;
      if (process.env.NODE_ENV === "production") {
        throw new CatalogError(422, "Tautan pembayaran mock tidak tersedia di production. Gunakan invoice transfer manual.");
      }
      const {paymentUrl} = await new MockPaymentAdapter().createPaymentLink({
        offerId: created.id, amount: check.offeredPrice, currency: product.currency, customerName: lead.name, description: product.name,
      });
      return tx.dealOffer.update({where: {id: created.id}, data: {paymentUrl}});
    }, {isolationLevel: "Serializable"});
    return Response.json({offer}, {status: 201});
  });
}
