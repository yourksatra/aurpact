import { z } from "zod";

const price = z.number().int().positive().max(2147483647);
export const productFields = z.object({
  sku: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(4000),
  basePrice: price,
  minPrice: price,
  maxDiscountPct: z.number().int().min(0).max(100).default(0),
  currency: z.string().regex(/^[A-Z]{3}$/).default("IDR"),
  active: z.boolean().default(true),
  verifiedFacts: z.array(z.string().trim().min(1).max(1000)).max(50).default([]),
});
export const productSchema = productFields.refine(p => p.minPrice <= p.basePrice, "Harga minimum melebihi harga dasar.");
export const productPatch = z.strictObject({
  ...productFields.shape,
  maxDiscountPct: productFields.shape.maxDiscountPct.removeDefault(),
  currency: productFields.shape.currency.removeDefault(),
  active: productFields.shape.active.removeDefault(),
  verifiedFacts: productFields.shape.verifiedFacts.removeDefault(),
}).partial();
export const offerSchema = z.object({
  productId: z.string().min(1),
  leadId: z.string().min(1).optional(),
  leadName: z.string().trim().min(1).max(200).optional(),
  requestedDiscountPct: z.number().int().min(0).max(100).default(0),
  createPaymentLink: z.boolean().default(false),
});
export const simulationSchema = offerSchema.omit({ createPaymentLink: true }).extend({
  message: z.string().trim().min(1).max(8000),
  persist: z.boolean().default(false),
});
