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

const STAGES: ConversationStage[] = [
  "intro",
  "qualify",
  "solution",
  "objection",
  "close",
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
  const workspace = workspaceName?.trim() || "Aurenco Core";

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
        setSyncedNote(
          `Tersinkron ke /api/simulate · stage kini ${data.nextStage}`
        );
      } else {
        setSyncedNote("API menolak permintaan · periksa pesan lalu coba lagi.");
      }
    } catch {
      setSyncedNote("Tidak dapat menghubungi /api/simulate · coba lagi.");
    } finally {
      setApiSyncing(false);
    }
  }

  return (
    <section
      id="simulator"
      aria-labelledby="simulator-heading"
      className="px-6 py-16 md:px-10 md:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Sticky live output fragment on desktop */}
        <div className="order-2 lg:order-1 lg:col-span-6">
          <div className="rounded-xl bg-[#F1F5F9] p-4 md:p-5 lg:sticky lg:top-6">
            <div data-ui="simulator-output" className="ui-card p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold leading-snug text-[#09090B]">
                    {workspace} · Output Mesin Deal
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#52525B]">
                    {PRODUCT.name} · Base IDR 2.500.000
                  </p>
                </div>
                <span className="rounded-full bg-[#DBEAFE] px-2.5 py-1 text-[13px] font-medium text-[#1E40AF]">
                  {intent}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#F4F4F5] p-3">
                  <p className="text-[13px] text-[#52525B]">Transisi Stage</p>
                  <p className="mt-1 text-[15px] font-semibold text-[#09090B]">
                    {stage} → {nextStage}
                  </p>
                </div>
                <div className="rounded-lg bg-[#F4F4F5] p-3">
                  <p className="text-[13px] text-[#52525B]">Gerbang Outbox</p>
                  <p className="mt-1 text-[15px] font-semibold text-[#09090B]">
                    {finalHitl ? "Wajib Approval" : "Auto-Complete"}
                  </p>
                </div>
              </div>

              {draft.priceCheck && (
                <div
                  className="mt-3 rounded-lg p-3"
                  style={{
                    backgroundColor: draft.priceCheck.allowed
                      ? "#ECFDF5"
                      : "#FEF2F2",
                    color: draft.priceCheck.allowed ? "#065F46" : "#991B1B",
                  }}
                >
                  <p className="text-[14px] font-semibold">
                    {draft.priceCheck.allowed
                      ? `Guardrail PASSED · IDR ${draft.priceCheck.offeredPrice.toLocaleString("id-ID")}`
                      : "Guardrail REJECTED"}
                  </p>
                  {draft.priceCheck.reason && (
                    <p className="mt-0.5 text-[13px] leading-snug">
                      {draft.priceCheck.reason}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-3 rounded-lg bg-[#FAFAFA] p-3.5">
                <p className="text-[13px] font-medium text-[#52525B]">
                  Draf balasan yang masuk antrean
                </p>
                <p className="mt-1.5 text-[14px] leading-[1.5] whitespace-pre-wrap text-[#09090B]">
                  {draft.body}
                </p>
              </div>

              {syncedNote && (
                <p className="mt-3 text-[13px] leading-snug font-medium text-[#2563EB]">
                  {syncedNote}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Interactive controls column */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <h2
            id="simulator-heading"
            data-reveal=""
            className="type-head text-[#09090B]"
          >
            Kendali di kode.
          </h2>
          <p
            data-reveal=""
            className="type-body mt-4 max-w-[48ch] text-[#3F3F46]"
          >
            Ubah balasan calon klien dan batas diskon; output di samping
            langsung menunjukkan tahap, gerbang Outbox, dan draf yang dihasilkan.
          </p>

          <div className="mt-9 space-y-9">
            <div data-reveal="">
              <h3 className="type-sub text-[#09090B]">
                Pesan prospek langsung diuji.
              </h3>
              <p className="type-body mt-2 max-w-[52ch] text-[#3F3F46]">
                Pilih skenario atau ketik balasan sendiri. Aturan deterministik
                membaca niat lebih dulu sebelum model bahasa dipanggil.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setMessage(preset.text)}
                    className="btn-press inline-flex h-11 items-center justify-center rounded-lg bg-[#F4F4F5] px-3.5 text-[15px] font-medium text-[#09090B] hover:bg-[#E4E4E7]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <label
                htmlFor="sim-message"
                className="mt-4 block text-[15px] font-medium text-[#3F3F46]"
              >
                Pesan calon klien
              </label>
              <textarea
                id="sim-message"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-2 block w-full resize-y rounded-lg bg-[#F4F4F5] px-3.5 py-3 text-[17px] leading-[1.5] text-[#09090B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              />
            </div>

            <div data-reveal="">
              <h3 className="type-sub text-[#09090B]">
                Batas diskon dikunci database.
              </h3>
              <p className="type-body mt-2 max-w-[52ch] text-[#3F3F46]">
                Katalog menetapkan diskon maksimal 15% dan harga lantai
                Rp 2.000.000. Geser permintaan diskon untuk melihat penolakan
                otomatis.
              </p>
              <div className="mt-4 rounded-xl bg-[#F4F4F5] p-4">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="discount-slider"
                    className="text-[15px] font-medium text-[#09090B]"
                  >
                    Permintaan diskon
                  </label>
                  <span className="type-sub tabular text-[#2563EB]">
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
                  className="mt-3 h-2 w-full cursor-pointer accent-[#2563EB]"
                />
                <div className="type-micro tabular mt-2 flex justify-between text-[#52525B]">
                  <span>0%</span>
                  <span>Batas 15%</span>
                  <span>30%</span>
                </div>
              </div>
            </div>

            <div data-reveal="">
              <h3 className="type-sub text-[#09090B]">
                Tahap negosiasi sadar konteks.
              </h3>
              <p className="type-body mt-2 max-w-[52ch] text-[#3F3F46]">
                State machine menjaga percakapan maju menuju kesepakatan atau
                berhenti rapi saat prospek menolak.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 sm:grid sm:grid-cols-5">
                {STAGES.map((s) => {
                  const active = stage === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStage(s)}
                      aria-pressed={active}
                      className={`btn-press inline-flex h-11 items-center justify-center rounded-lg px-4 text-[15px] font-medium ${
                        active
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7]"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <div data-reveal="">
              <h3 className="type-sub text-[#09090B]">
                Satu gerbang persetujuan owner.
              </h3>
              <p className="type-body mt-2 max-w-[52ch] text-[#3F3F46]">
                Setiap penawaran harga dan tautan bayar menunggu di Approval
                Outbox sebelum dikirim lewat adapter kanal.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setHitlRequired((v) => !v)}
                  aria-pressed={hitlRequired}
                  className={`btn-press inline-flex h-11 items-center rounded-lg px-4 text-[15px] font-medium ${
                    hitlRequired
                      ? "bg-[#09090B] text-white hover:bg-[#18181B]"
                      : "bg-[#E4E4E7] text-[#09090B] hover:bg-[#D4D4D8]"
                  }`}
                >
                  HITL Outbox: {hitlRequired ? "Aktif" : "Nonaktif"}
                </button>
                <button
                  type="button"
                  onClick={syncServerSimulation}
                  disabled={apiSyncing}
                  className="btn-press inline-flex h-11 items-center rounded-lg bg-[#2563EB] px-4 text-[15px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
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
