"use client";

import { useState } from "react";

type DraftState = "pending" | "approved" | "rejected";

export function HeroOutboxFragment() {
  const [status, setStatus] = useState<DraftState>("pending");
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(
    "Halo Pak Budi, untuk JATA Studio kami bisa ajukan Aurpact Growth Plan di Rp 2.125.000 (diskon 15% sesuai batas paket). Jika cocok, saya siapkan link pembayarannya."
  );

  return (
    <div className="rounded-2xl bg-[#F1F5F9] p-2.5 md:p-3">
      <div
        data-ui="outbox-hero"
        className="ui-card w-full p-5 md:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-[#09090B]">
              Approval Outbox · HITL Review
            </p>
            <p className="mt-0.5 text-[13px] text-[#52525B]">
              Budi Pratama · JATA Studio · WhatsApp Adapter
            </p>
          </div>
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium"
            style={{
              backgroundColor:
                status === "approved"
                  ? "#D1FAE5"
                  : status === "rejected"
                    ? "#FEE2E2"
                    : "#FEF3C7",
              color:
                status === "approved"
                  ? "#065F46"
                  : status === "rejected"
                    ? "#991B1B"
                    : "#92400E",
            }}
          >
            {status === "approved"
              ? "Approved"
              : status === "rejected"
                ? "Rejected"
                : "Pending Approval"}
          </span>
        </div>

        <div className="grid gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-2">
          <div className="ui-sub p-3">
            <p className="text-[12px] text-[#52525B]">AI Draft Offer</p>
            <p className="tabular mt-0.5 text-[14px] font-semibold text-[#09090B]">
              Growth Plan · Rp 2.125.000
            </p>
            <p className="mt-0.5 text-[12px] text-[#3F3F46]">
              Diskon 15% (Max 15%)
            </p>
          </div>

          <div className="rounded-lg bg-[#ECFDF5] p-3">
            <p className="text-[12px] text-[#065F46]">Guardrail Check</p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#065F46]">
              PASSED
            </p>
            <p className="tabular mt-0.5 text-[12px] text-[#047857]">
              MinPrice DB: Rp 2.000.000
            </p>
          </div>
        </div>

        <div className="mt-4">
          <p className="mb-1.5 text-[13px] font-medium text-[#3F3F46]">
            Draf Balasan AI (siap disunting owner)
          </p>
          {editing ? (
            <textarea
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              aria-label="Draf balasan AI yang bisa disunting owner"
              className="ui-field w-full bg-white p-3 text-[13px] leading-relaxed text-[#09090B]"
            />
          ) : (
            <div className="ui-sub p-3 text-[13px] leading-relaxed text-[#09090B]">
              {draftText}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setStatus("approved");
            }}
            className="btn-press inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[13px] font-medium text-white hover:bg-[#1D4ED8]"
          >
            Approve &amp; Send
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="btn-press inline-flex h-10 items-center rounded-lg bg-[#F4F4F5] px-3.5 text-[13px] font-medium text-[#09090B] hover:bg-[#E4E4E7]"
          >
            {editing ? "Simpan Teks" : "Edit Draft"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setStatus("rejected");
            }}
            className="btn-press inline-flex h-10 items-center rounded-lg bg-[#FEF2F2] px-3.5 text-[13px] font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
          >
            Reject
          </button>
          {status !== "pending" && (
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setStatus("pending");
              }}
              className="btn-press ml-auto inline-flex h-10 items-center rounded-lg px-2.5 text-[13px] font-medium text-[#52525B] hover:text-[#09090B]"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
