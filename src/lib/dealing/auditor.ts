import { validateOfferPrice, type ProductGuardrail } from "./state.ts";

export interface CatalogProduct extends ProductGuardrail {
  description: string;
  verifiedFacts: string[];
}

export function auditDeal(product: CatalogProduct, discount: number, claims: string[], offeredPrice?: number) {
  const priceCheck = validateOfferPrice(product, discount);
  const notes: string[] = [];
  if (!priceCheck.allowed) notes.push(priceCheck.reason!);
  if (offeredPrice !== undefined && offeredPrice !== priceCheck.offeredPrice) notes.push("Harga penawaran berbeda dari katalog.");
  const facts = new Set([product.description, ...product.verifiedFacts].map(fact => fact.trim()).filter(Boolean));
  if (claims.some(claim => !facts.has(claim.trim()))) notes.push("Klaim tidak tercantum dalam fakta produk.");
  const currency = product.currency.replace(/[^A-Za-z]/g, "");
  const moneyPattern = new RegExp("\\b(?:" + currency + (currency === "IDR" ? "|Rp" : "") + ")\\.?\\s*([0-9]+(?:[.,][0-9]+)*)", "gi");
  for (const claim of claims) {
    const prices = Array.from(claim.matchAll(moneyPattern), match => Number(match[1].replace(/[.,]/g, "")));
    if (prices.some(price => price !== product.basePrice && price !== priceCheck.offeredPrice)) {
      notes.push("Harga dalam fakta berbeda dari harga katalog atau penawaran.");
    }
    const discounts = Array.from(claim.matchAll(/(?:diskon|discount)\s*(?:sebesar\s*)?(\d+(?:[.,]\d+)?)\s*%/gi), match => Number(match[1].replace(",", ".")));
    if (discounts.some(value => value !== discount)) notes.push("Diskon dalam fakta berbeda dari penawaran.");
  }
  return { passed: notes.length === 0, notes };
}
