"use client";

import { useState } from "react";
import {
  buildSimulatorDraft,
  classifyIntent,
  nextConversationStage,
  type ConversationStage,
  type ProductGuardrail,
} from "@/lib/dealing/state";

const PRODUCT: ProductGuardrail = {
  name: "Aurpact Growth Plan",
  basePrice: 2_500_000,
  minPrice: 2_000_000,
  maxDiscountPct: 15,
  currency: "IDR",
};

const PRESETS = [
  { label: "Tanya harga", text: "Berapa harga paketnya kak?" },
  { label: "Minta diskon", text: "Mahal ya, bisa kurangin lagi harganya?" },
  { label: "Siap bayar", text: "Oke deal, kirim invoice sekarang." },
  { label: "Berhenti", text: "STOP jangan hubungi nomor ini lagi." },
];

export function PinnedSimulator({
  workspaceName,
}: {
  workspaceName?: string;
}) {
  const [message, setMessage] = useState(
    "Harganya masih tinggi, bisa diskon 20% buat tim kami?"
  );
  const [stage, setStage] = useState<ConversationStage>("solution");
  const [discount, setDiscount] = useState<number>(20);
  const [hitlRequired, setHitlRequired] = useState<boolean>(true);
  const [apiSyncing, setApiSyncing] = useState<boolean>(false);
  const [syncedNote, setSyncedNote] = useState<string | null>(null);

  const intent = classifyIntent(message);
  const nextStage = nextConversationStage(stage, intent);
  const paymentUrl =
    intent === "close"
      ? "https://pay.aurpact.local/checkout/pay_mock_phase0"
      : undefined;

  const draft = buildSimulatorDraft({
    leadName: "Budi (CV Maju)",
    intent,
    stage: nextStage,
    product: PRODUCT,
    requestedDiscountPct: discount,
    paymentUrl,
  });

  const finalHitl = hitlRequired ? draft.requiresHitl : false;

  async function syncServerSimulation() {
    setApiSyncing(true);
    setSyncedNote(null);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadName: "Budi (CV Maju)",
          message,
          currentStage: stage,
          requestedDiscountPct: discount,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { nextStage: ConversationStage };
        setStage(data.nextStage);
        setSyncedNote(`Tersinkron ke /api/simulate · stage kini ${data.nextStage}`);
      }
    } finally {
      setApiSyncing(false);
    }
  }

  return (
    <section id="simulator" className="bg-[#FAFAFA]">
      <div className="grid gap-10 px-6 py-20 md:px-10 lg:grid-cols-12 lg:gap-12 lg:py-28">
        {/* Sticky live output fragment on desktop */}
        <div className="lg:col-span-6">
          <div className="rounded-xl bg-[#F1F5F9] p-5 lg:sticky lg:top-16 lg:p-8">
            <div data-ui="simulator-output" className="p-5 lg:p-6">
              <div className="flex items-center justify-between gap-3 pb-3">
                <div>
                  <p className="text-[15px] font-semibold text-[#09090B]">
                    {workspaceName?.trim() || "Aurenco Core"} · Output Mesin Deal
                  </p>
                  <p className="text-[14px] text-[#52525B]">
                    {PRODUCT.name} · Base IDR 2.500.000
                  </p>
                </div>
                <span className="rounded-md bg-[#DBEAFE] px-2.5 py-1 text-[14px] font-medium text-[#1E40AF]">
                  {intent}
                </span>
              </div>

              <div className="ui-divider grid grid-cols-2 gap-3 pt-4">
                <div className="rounded-lg bg-[#F4F4F5] p-3">
                  <p className="text-[14px] text-[#52525B]">Transisi Stage</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[#09090B]">
                    {stage} → {nextStage}
                  </p>
                </div>
                <div className="rounded-lg bg-[#F4F4F5] p-3">
                  <p className="text-[14px] text-[#52525B]">Gerbang Outbox</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[#09090B]">
                    {finalHitl ? "Wajib Approval" : "Auto-Complete"}
                  </p>
                </div>
              </div>

              {draft.priceCheck && (
                <div
                  className="mt-3 rounded-lg p-3 text-[14px]"
                  style={{
                    backgroundColor: draft.priceCheck.allowed
                      ? "#ECFDF5"
                      : "#FEF2F2",
                    color: draft.priceCheck.allowed ? "#065F46" : "#991B1B",
                  }}
                >
                  <p className="font-semibold">
                    {draft.priceCheck.allowed
                      ? `Guardrail PASSED · IDR ${draft.priceCheck.offeredPrice.toLocaleString("id-ID")}`
                      : "Guardrail REJECTED"}
                  </p>
                  {draft.priceCheck.reason && (
                    <p className="mt-0.5 text-[14px]">{draft.priceCheck.reason}</p>
                  )}
                </div>
              )}

              <div className="mt-4 rounded-lg bg-[#FAFAFA] p-3.5">
                <p className="text-[14px] font-medium text-[#52525B]">
                  Draft Balasan yang Masuk Antrean
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-[14px] text-[#09090B]">
                  {draft.body}
                </p>
              </div>

              {syncedNote && (
                <p className="mt-3 text-[14px] font-medium text-[#2563EB]">
                  {syncedNote}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Interactive controls column */}
        <div className="lg:col-span-6 lg:max-w-[50ch]">
          <h2
            data-reveal=""
            className="text-[clamp(2rem,2.8vw,2.75rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-[#09090B]"
          >
            Kendali di kode
          </h2>

          <div className="mt-8 space-y-10">
            <div data-reveal="">
              <h3 className="text-[22px] font-semibold leading-snug text-[#09090B]">
                Pesan prospek langsung diuji
              </h3>
              <p className="mt-2 text-[17px] text-[#09090B]">
                Pilih skenario atau ketik balasan calon klien. Aturan deterministik membaca niat lebih dulu sebelum memanggil model bahasa.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setMessage(p.text)}
                    className="btn-press rounded-md bg-[#F4F4F5] px-3 py-2 text-[14px] font-medium text-[#09090B] hover:bg-[#E2E8F0]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-label="Pesan prospek"
                className="mt-3 w-full rounded-lg border border-[#CBD5E1] bg-white p-3 text-[15px] text-[#09090B]"
              />
            </div>

            <div data-reveal="">
              <h3 className="text-[22px] font-semibold leading-snug text-[#09090B]">
                Batas diskon dikunci database
              </h3>
              <p className="mt-2 text-[17px] text-[#09090B]">
                Katalog produk menetapkan batas maksimal diskon 15% dan harga lantai Rp 2.000.000. Geser permintaan diskon untuk melihat penolakan otomatis.
              </p>
              <div className="mt-4 rounded-lg bg-[#F4F4F5] p-4">
                <div className="flex items-center justify-between text-[15px] font-medium text-[#09090B]">
                  <label htmlFor="discount-slider">Permintaan diskon</label>
                  <span className="tabular font-semibold text-[#2563EB]">
                    {discount}%
                  </span>
                </div>
                <input
                  id="discount-slider"
                  type="range"
                  min={0}
                  max={30}
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="mt-3 w-full accent-[#2563EB]"
                />
              </div>
            </div>

            <div data-reveal="">
              <h3 className="text-[22px] font-semibold leading-snug text-[#09090B]">
                Tahap negosiasi sadar konteks
              </h3>
              <p className="mt-2 text-[17px] text-[#09090B]">
                State machine menjaga arah percakapan hanya maju menuju kesepakatan atau berhenti rapi saat prospek menolak.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(["intro", "qualify", "solution", "objection", "close"] as const).map(
                  (s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStage(s)}
                      className="btn-press rounded-md px-3.5 py-2 text-[14px] font-medium"
                      style={{
                        backgroundColor: stage === s ? "#2563EB" : "#F4F4F5",
                        color: stage === s ? "#FFFFFF" : "#09090B",
                      }}
                    >
                      {s}
                    </button>
                  )
                )}
              </div>
            </div>

            <div data-reveal="">
              <h3 className="text-[22px] font-semibold leading-snug text-[#09090B]">
                Satu gerbang persetujuan owner
              </h3>
              <p className="mt-2 text-[17px] text-[#09090B]">
                Setiap penawaran harga dan tautan bayar menunggu di Approval Outbox sebelum dikirim lewat adapter kanal.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setHitlRequired((v) => !v)}
                  className="btn-press rounded-md px-4 py-2.5 text-[14px] font-medium"
                  style={{
                    backgroundColor: hitlRequired ? "#09090B" : "#E2E8F0",
                    color: hitlRequired ? "#FFFFFF" : "#09090B",
                  }}
                >
                  HITL Outbox: {hitlRequired ? "Aktif" : "Nonaktif"}
                </button>
                <button
                  type="button"
                  onClick={syncServerSimulation}
                  disabled={apiSyncing}
                  className="btn-press rounded-md bg-[#2563EB] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {apiSyncing ? "Menghubungi API..." : "Uji via /api/simulate"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
