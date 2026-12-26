import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import type { Prisma } from "@prisma/client";
import {
  MockPaymentError,
  settleMockOffer,
  verifyMockPaymentSignature,
} from "../src/lib/dealing/mock-payment.ts";

test("mock payment signature binds the exact webhook body", () => {
  const body = '{"offerId":"offer-1","status":"paid","amount":2125000,"currency":"IDR"}';
  const secret = "mock-payment-secret-for-tests-only";
  const signature = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

  assert.equal(verifyMockPaymentSignature(body, signature, secret), true);
  assert.equal(verifyMockPaymentSignature(body + " ", signature, secret), false);
  assert.equal(verifyMockPaymentSignature(body, signature, secret + "-other"), false);
  assert.equal(verifyMockPaymentSignature(body, "sha256=invalid", secret), false);
  assert.equal(verifyMockPaymentSignature(body, null, secret), false);
});

function paymentFixture(status = "approved") {
  const lead = { id: "lead-1", workspaceId: "workspace-1", pipeline: "negotiating", needsReply: true };
  const offer = {
    id: "offer-1",
    status,
    leadId: lead.id,
    lead,
    product: { workspaceId: "workspace-1" },
    offeredPrice: 2125000,
    paymentUrl: "https://pay.aurpact.local/checkout/pay_mock_offer-1?amount=2125000&currency=IDR",
  };
  let settlements = 0;
  const transaction = {
    dealOffer: {
      findUnique: async () => offer,
      update: async ({ data }: { data: { status: string } }) => {
        settlements++;
        Object.assign(offer, data);
        return offer;
      },
    },
    lead: {
      update: async ({ where, data }: { where: { id: string }; data: Partial<typeof lead> }) => {
        assert.equal(where.id, lead.id);
        Object.assign(lead, data);
        return lead;
      },
    },
  } as unknown as Prisma.TransactionClient;

  return { transaction, offer, lead, settlements: () => settlements };
}

test("an approved signed mock payment settles the offer and lead once", async () => {
  const fixture = paymentFixture();
  const options = { event: { amount: 2125000, currency: "IDR" } };
  const settled = await settleMockOffer(fixture.transaction, fixture.offer.id, options);
  assert.equal(settled.status, "paid");
  assert.equal(settled.lead.pipeline, "won");
  assert.equal(settled.lead.needsReply, false);
  await settleMockOffer(fixture.transaction, fixture.offer.id, options);
  assert.equal(fixture.settlements(), 1);
});

test("mock payment protects workspace, issued amount and approval state", async () => {
  const fixture = paymentFixture("pending");
  await assert.rejects(
    settleMockOffer(fixture.transaction, fixture.offer.id, { workspaceId: "other-workspace" }),
    (error: unknown) => error instanceof MockPaymentError && error.status === 404,
  );
  await assert.rejects(
    settleMockOffer(fixture.transaction, fixture.offer.id, { event: { amount: 1, currency: "IDR" } }),
    (error: unknown) => error instanceof MockPaymentError && error.status === 422,
  );
  await assert.rejects(
    settleMockOffer(fixture.transaction, fixture.offer.id, { workspaceId: "workspace-1" }),
    (error: unknown) => error instanceof MockPaymentError && error.status === 409,
  );
  assert.equal(fixture.lead.pipeline, "negotiating");
  assert.equal(fixture.settlements(), 0);
});
