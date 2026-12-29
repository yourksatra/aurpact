import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { hasDatabase, prepareTestEnv } from "./helpers/env.ts";

prepareTestEnv();

const { prisma } = await import("../src/lib/db.ts");
const {
  createInvoiceForOffer,
  listInvoices,
  submitInvoicePayment,
  verifyInvoicePaid,
  voidInvoice,
  InvoiceError,
} = await import("../src/lib/invoices/service.ts");

const createdWorkspaces: string[] = [];
const createdUsers: string[] = [];

async function makeUser() {
  const user = await prisma.user.create({
    data: {
      email: `invoice-${randomUUID()}@example.test`,
      name: "Invoice Actor",
      passwordHash: "not-a-real-hash",
    },
  });
  createdUsers.push(user.id);
  return user.id;
}

async function makeWorkspace(options: { withBank?: boolean; prefix?: string } = {}) {
  const workspace = await prisma.workspace.create({
    data: { name: "Invoice Test", slug: `test-invoice-${randomUUID()}` },
  });
  createdWorkspaces.push(workspace.id);
  if (options.withBank !== false) {
    await prisma.paymentConfig.create({
      data: {
        workspaceId: workspace.id,
        providerKey: "manual-bank-transfer",
        publicConfig: {
          bankName: "BCA",
          accountNumber: "1234567890",
          accountHolder: "PT Aurenco Nusantara",
          instructions: "Transfer sesuai nominal lalu kirim bukti.",
          invoicePrefix: options.prefix ?? "INV",
        },
        enabled: true,
        isDefault: true,
      },
    });
  }
  return workspace.id;
}

async function makeApprovedOffer(
  workspaceId: string,
  options: { price?: number; status?: string; pipeline?: string } = {}
) {
  const product = await prisma.product.create({
    data: {
      workspaceId,
      sku: `SKU-${randomUUID().slice(0, 8)}`,
      name: "Paket Implementasi",
      description: "Produk uji invoice",
      basePrice: 10_000_000,
      minPrice: 5_000_000,
    },
  });
  const lead = await prisma.lead.create({
    data: {
      workspaceId,
      name: "Budi Pembeli",
      contact: "081234567890",
      channel: "whatsapp",
      pipeline: options.pipeline ?? "negotiation",
    },
  });
  const offer = await prisma.dealOffer.create({
    data: {
      leadId: lead.id,
      productId: product.id,
      offeredPrice: options.price ?? 7_500_000,
      discountPct: 25,
      status: options.status ?? "approved",
      auditorPassed: true,
    },
  });
  return { product, lead, offer };
}

function isInvoiceError(status: number) {
  return (error: unknown) => error instanceof InvoiceError && error.status === status;
}

describe("Invoice transfer bank manual", { skip: !hasDatabase() }, () => {
  after(async () => {
    for (const workspaceId of createdWorkspaces) {
      await prisma.workspace.deleteMany({ where: { id: workspaceId } }).catch(() => {});
    }
    for (const userId of createdUsers) {
      await prisma.user.deleteMany({ where: { id: userId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("menerbitkan invoice idempoten dengan snapshot rekening dan nomor berurutan", async () => {
    const workspaceId = await makeWorkspace({ prefix: "AUR" });
    const actor = await makeUser();
    const first = await makeApprovedOffer(workspaceId, { price: 7_500_000 });
    const created = await createInvoiceForOffer({ workspaceId, actorUserId: actor, offerId: first.offer.id });
    assert.equal(created.reused, false);
    assert.equal(created.invoice.status, "unpaid");
    assert.equal(created.invoice.amount, 7_500_000);
    assert.equal(created.invoice.currency, "IDR");
    assert.match(created.invoice.number, /^AUR-\d{4}-\d{2}-0001$/);
    assert.deepEqual(created.invoice.bankSnapshot, {
      providerKey: "manual-bank-transfer",
      bankName: "BCA",
      accountNumber: "1234567890",
      accountHolder: "PT Aurenco Nusantara",
      instructions: "Transfer sesuai nominal lalu kirim bukti.",
      invoicePrefix: "AUR",
    });

    const again = await createInvoiceForOffer({ workspaceId, actorUserId: actor, offerId: first.offer.id });
    assert.equal(again.reused, true);
    assert.equal(again.invoice.id, created.invoice.id);
    assert.equal(await prisma.invoice.count({ where: { workspaceId } }), 1);

    // Changing the bank config must not mutate invoices already issued.
    await prisma.paymentConfig.update({
      where: { workspaceId_providerKey: { workspaceId, providerKey: "manual-bank-transfer" } },
      data: {
        publicConfig: {
          bankName: "Mandiri",
          accountNumber: "9999999999",
          accountHolder: "PT Aurenco Baru",
          instructions: "Rekening baru.",
          invoicePrefix: "AUR",
        },
      },
    });
    const second = await makeApprovedOffer(workspaceId, { price: 6_000_000 });
    const next = await createInvoiceForOffer({ workspaceId, actorUserId: actor, offerId: second.offer.id });
    assert.equal(next.reused, false);
    assert.match(next.invoice.number, /^AUR-\d{4}-\d{2}-0002$/);
    assert.equal((next.invoice.bankSnapshot as { bankName: string }).bankName, "Mandiri");
    const oldReloaded = await prisma.invoice.findUniqueOrThrow({ where: { id: created.invoice.id } });
    assert.equal((oldReloaded.bankSnapshot as { bankName: string }).bankName, "BCA");

    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "invoice.created" } }),
      2
    );
  });

  it("menolak invoice untuk penawaran yang belum disetujui atau rekening belum aktif", async () => {
    const workspaceId = await makeWorkspace();
    const actor = await makeUser();
    const pending = await makeApprovedOffer(workspaceId, { status: "pending" });
    await assert.rejects(
      createInvoiceForOffer({ workspaceId, actorUserId: actor, offerId: pending.offer.id }),
      isInvoiceError(422)
    );
    const paidOffer = await makeApprovedOffer(workspaceId, { status: "paid" });
    await assert.rejects(
      createInvoiceForOffer({ workspaceId, actorUserId: actor, offerId: paidOffer.offer.id }),
      isInvoiceError(409)
    );

    const noBank = await makeWorkspace({ withBank: false });
    const offer = await makeApprovedOffer(noBank);
    await assert.rejects(
      createInvoiceForOffer({ workspaceId: noBank, actorUserId: actor, offerId: offer.offer.id }),
      isInvoiceError(422)
    );

    const disabledWs = await makeWorkspace({ withBank: false });
    await prisma.paymentConfig.create({
      data: {
        workspaceId: disabledWs,
        providerKey: "manual-bank-transfer",
        publicConfig: {
          bankName: "BCA",
          accountNumber: "1234567890",
          accountHolder: "PT Aurenco",
          instructions: "Instruksi.",
          invoicePrefix: "INV",
        },
        enabled: false,
      },
    });
    const disabledOffer = await makeApprovedOffer(disabledWs);
    await assert.rejects(
      createInvoiceForOffer({ workspaceId: disabledWs, actorUserId: actor, offerId: disabledOffer.offer.id }),
      isInvoiceError(422)
    );
  });

  it("mengizinkan operator mengajukan bukti bayar tetapi verifikasi/void hanya Owner atau Admin", async () => {
    const workspaceId = await makeWorkspace();
    const owner = await makeUser();
    const admin = await makeUser();
    const operator = await makeUser();
    const { offer } = await makeApprovedOffer(workspaceId);
    const { invoice } = await createInvoiceForOffer({ workspaceId, actorUserId: operator, offerId: offer.id });

    const invalidNote = await submitInvoicePayment({
      workspaceId,
      actorUserId: operator,
      invoiceId: invoice.id,
      note: " ",
    }).catch((error) => error);
    assert.ok(invalidNote instanceof InvoiceError && invalidNote.status === 422);

    const submitted = await submitInvoicePayment({
      workspaceId,
      actorUserId: operator,
      invoiceId: invoice.id,
      note: "Transfer BCA a.n. Budi, ref 12345",
    });
    assert.equal(submitted.reused, false);
    assert.equal(submitted.invoice.status, "awaiting_verification");
    assert.equal(submitted.invoice.paymentNote, "Transfer BCA a.n. Budi, ref 12345");

    const duplicate = await submitInvoicePayment({
      workspaceId,
      actorUserId: operator,
      invoiceId: invoice.id,
      note: "Transfer BCA a.n. Budi, ref 12345",
    });
    assert.equal(duplicate.reused, true);
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "invoice.payment_submitted" } }),
      1
    );

    const updatedNote = await submitInvoicePayment({
      workspaceId,
      actorUserId: operator,
      invoiceId: invoice.id,
      note: "Koreksi: transfer BCA ref 12346",
    });
    assert.equal(updatedNote.reused, false);
    assert.equal(updatedNote.invoice.paymentNote, "Koreksi: transfer BCA ref 12346");

    await assert.rejects(
      verifyInvoicePaid({ workspaceId, actorUserId: operator, invoiceId: invoice.id, role: "operator" }),
      isInvoiceError(403)
    );
    await assert.rejects(
      verifyInvoicePaid({ workspaceId, actorUserId: operator, invoiceId: invoice.id, role: "viewer" }),
      isInvoiceError(403)
    );
    await assert.rejects(
      verifyInvoicePaid({ workspaceId, actorUserId: operator, invoiceId: invoice.id }),
      isInvoiceError(403)
    );
    await assert.rejects(
      voidInvoice({ workspaceId, actorUserId: operator, invoiceId: invoice.id, role: "operator", reason: "Salah nominal" }),
      isInvoiceError(403)
    );

    // Admin may verify; verifying again is idempotent and does not duplicate audit.
    const paid = await verifyInvoicePaid({ workspaceId, actorUserId: admin, invoiceId: invoice.id, role: "admin" });
    assert.equal(paid.alreadyPaid, false);
    assert.equal(paid.invoice.status, "paid");
    assert.ok(paid.invoice.paidAt);
    assert.equal(paid.invoice.verifiedBy?.id, admin);
    const reloadedOffer = await prisma.dealOffer.findUniqueOrThrow({ where: { id: offer.id } });
    assert.equal(reloadedOffer.status, "paid");
    const reloadedLead = await prisma.lead.findUniqueOrThrow({ where: { id: offer.leadId } });
    assert.equal(reloadedLead.pipeline, "won");
    assert.equal(reloadedLead.needsReply, false);

    const secondVerify = await verifyInvoicePaid({ workspaceId, actorUserId: owner, invoiceId: invoice.id, role: "owner" });
    assert.equal(secondVerify.alreadyPaid, true);
    assert.equal(secondVerify.invoice.verifiedBy?.id, admin);
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "invoice.verified_paid" } }),
      1
    );
    assert.ok(
      await prisma.auditLog.findFirst({
        where: { workspaceId, action: "invoice.verified_paid", actorUserId: admin, entityId: invoice.id },
      })
    );

    await assert.rejects(
      voidInvoice({ workspaceId, actorUserId: owner, invoiceId: invoice.id, role: "owner", reason: "Sudah lunas" }),
      isInvoiceError(409)
    );
    await assert.rejects(
      submitInvoicePayment({ workspaceId, actorUserId: operator, invoiceId: invoice.id, note: "Terlambat" }),
      isInvoiceError(409)
    );
  });

  it("membatalkan invoice belum lunas dengan alasan dan menghentikan transisi lain", async () => {
    const workspaceId = await makeWorkspace();
    const owner = await makeUser();
    const operator = await makeUser();
    const { offer } = await makeApprovedOffer(workspaceId);
    const { invoice } = await createInvoiceForOffer({ workspaceId, actorUserId: owner, offerId: offer.id });
    await submitInvoicePayment({
      workspaceId,
      actorUserId: operator,
      invoiceId: invoice.id,
      note: "Sudah transfer tapi salah nominal",
    });

    const noReason = await voidInvoice({
      workspaceId,
      actorUserId: owner,
      invoiceId: invoice.id,
      role: "owner",
      reason: "x",
    }).catch((error) => error);
    assert.ok(noReason instanceof InvoiceError && noReason.status === 422);

    const voided = await voidInvoice({
      workspaceId,
      actorUserId: owner,
      invoiceId: invoice.id,
      role: "owner",
      reason: "Salah nominal, pelanggan transfer ulang",
    });
    assert.equal(voided.alreadyVoid, false);
    assert.equal(voided.invoice.status, "void");
    assert.equal(voided.invoice.voidReason, "Salah nominal, pelanggan transfer ulang");
    assert.ok(voided.invoice.voidedAt);
    assert.equal((await prisma.dealOffer.findUniqueOrThrow({ where: { id: offer.id } })).status, "approved");
    assert.equal((await prisma.lead.findUniqueOrThrow({ where: { id: offer.leadId } })).pipeline, "negotiation");

    const repeat = await voidInvoice({
      workspaceId,
      actorUserId: owner,
      invoiceId: invoice.id,
      role: "owner",
      reason: "Salah nominal, pelanggan transfer ulang",
    });
    assert.equal(repeat.alreadyVoid, true);
    assert.equal(
      await prisma.auditLog.count({ where: { workspaceId, action: "invoice.voided" } }),
      1
    );

    await assert.rejects(
      verifyInvoicePaid({ workspaceId, actorUserId: owner, invoiceId: invoice.id, role: "owner" }),
      isInvoiceError(409)
    );
    await assert.rejects(
      submitInvoicePayment({ workspaceId, actorUserId: operator, invoiceId: invoice.id, note: "Coba lagi" }),
      isInvoiceError(409)
    );

    // A new invoice can be issued for the offer after the previous one was voided.
    const replacement = await createInvoiceForOffer({ workspaceId, actorUserId: owner, offerId: offer.id });
    assert.equal(replacement.reused, false);
    assert.notEqual(replacement.invoice.id, invoice.id);
    assert.match(replacement.invoice.number, /-0002$/);
  });

  it("mengisolasi invoice antar workspace dan menjaga daftar per workspace", async () => {
    const workspaceA = await makeWorkspace();
    const workspaceB = await makeWorkspace();
    const actor = await makeUser();
    const a = await makeApprovedOffer(workspaceA);
    const { invoice } = await createInvoiceForOffer({ workspaceId: workspaceA, actorUserId: actor, offerId: a.offer.id });

    await assert.rejects(
      createInvoiceForOffer({ workspaceId: workspaceB, actorUserId: actor, offerId: a.offer.id }),
      isInvoiceError(404)
    );
    await assert.rejects(
      submitInvoicePayment({ workspaceId: workspaceB, actorUserId: actor, invoiceId: invoice.id, note: "Bukti" }),
      isInvoiceError(404)
    );
    await assert.rejects(
      verifyInvoicePaid({ workspaceId: workspaceB, actorUserId: actor, invoiceId: invoice.id, role: "owner" }),
      isInvoiceError(404)
    );
    await assert.rejects(
      voidInvoice({ workspaceId: workspaceB, actorUserId: actor, invoiceId: invoice.id, role: "owner", reason: "Batal" }),
      isInvoiceError(404)
    );
    assert.equal((await listInvoices(workspaceA)).length, 1);
    assert.equal((await listInvoices(workspaceB)).length, 0);
    assert.equal(
      (await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).status,
      "unpaid"
    );
  });
});
