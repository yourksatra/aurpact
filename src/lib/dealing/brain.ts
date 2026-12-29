import { z } from "zod";
import { structuredReply } from "../ai/client.ts";
import { auditDeal, type CatalogProduct } from "./auditor.ts";
import { buildSimulatorDraft, classifyIntent, nextConversationStage, validateOfferPrice, type ConversationStage } from "./state.ts";

const intentResponse = z.object({ intent: z.enum(["interested", "price", "objection", "close", "not_now", "question", "opt_out", "other"]) });

export async function classifyIntentWithFallback(message: string, workspaceId?: string) {
  const intent = classifyIntent(message);
  if (intent !== "other") return intent;
  const reply = await structuredReply(
    "Classify this sales message. Return JSON with intent from: interested, price, objection, close, not_now, question, opt_out, other.",
    message,
    intentResponse,
    { workspaceId }
  );
  return reply?.intent ?? "other";
}

export async function generateDealReply(
  product: CatalogProduct,
  leadName: string,
  current: ConversationStage,
  message: string,
  discount: number,
  workspaceId?: string
) {
  const intent = await classifyIntentWithFallback(message, workspaceId);
  const stage = nextConversationStage(current, intent);
  const draft = buildSimulatorDraft({ product, leadName, stage, intent, requestedDiscountPct: discount });
  let claims: string[] = [];
  if (["question", "other", "interested"].includes(intent)) {
    const suggested = await structuredReply(
      "Select at most two relevant exact catalog facts. Return JSON {claims: string[]}. Do not rewrite facts.",
      { message, description: product.description, facts: product.verifiedFacts },
      z.object({ claims: z.array(z.string().max(4000)).max(2) }),
      { workspaceId }
    );
    claims = suggested?.claims ?? (product.verifiedFacts.length ? product.verifiedFacts.slice(0, 1) : [product.description]);
  }
  const priceCheck = validateOfferPrice(product, discount);
  const audit = auditDeal(product, discount, claims, priceCheck.offeredPrice);
  if (audit.passed && claims.length) draft.body += "\n" + claims.join(" ");
  return { intent, stage, draft, audit, priceCheck };
}
