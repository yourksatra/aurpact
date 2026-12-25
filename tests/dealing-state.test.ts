import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildSimulatorDraft,
  classifyIntent,
  nextConversationStage,
  validateOfferPrice,
} from "../src/lib/dealing/state.ts";

const PRODUCT = {
  name: "Aurpact Growth Plan",
  basePrice: 2_500_000,
  minPrice: 2_000_000,
  maxDiscountPct: 15,
  currency: "IDR",
};

describe("Aurpact Dealing State & Guardrails", () => {
  it("classifies intent deterministically", () => {
    assert.equal(classifyIntent("Berapa harga paketnya?"), "price");
    assert.equal(classifyIntent("Mahal kak, bisa nego?"), "objection");
    assert.equal(classifyIntent("Oke deal, kirim invoice"), "close");
    assert.equal(classifyIntent("STOP jangan hubungi"), "opt_out");
  });

  it("advances stage forward and stops on opt_out", () => {
    assert.equal(nextConversationStage("intro", "interested"), "qualify");
    assert.equal(nextConversationStage("qualify", "price"), "solution");
    assert.equal(nextConversationStage("solution", "close"), "close");
    assert.equal(nextConversationStage("solution", "opt_out"), "end");
  });

  it("enforces maxDiscountPct and minPrice guardrails", () => {
    const ok = validateOfferPrice(PRODUCT, 10);
    assert.equal(ok.allowed, true);
    assert.equal(ok.offeredPrice, 2_250_000);

    const overMax = validateOfferPrice(PRODUCT, 20);
    assert.equal(overMax.allowed, false);

    const tightMin = validateOfferPrice({ ...PRODUCT, minPrice: 2_400_000 }, 10);
    assert.equal(tightMin.allowed, false);
  });

  it("requires HITL approval for price/objection drafts", () => {
    const draft = buildSimulatorDraft({
      leadName: "Sari",
      intent: "objection",
      stage: "objection",
      product: PRODUCT,
      requestedDiscountPct: 25,
    });
    assert.equal(draft.requiresHitl, true);
    assert.equal(draft.priceCheck?.allowed, false);
  });
});
