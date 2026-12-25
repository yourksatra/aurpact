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
    <div
      data-ui="outbox-hero"
      className="w-full max-w-[620px] p-5 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div>
          <p className="text-[15px] font-semibold text-[#09090B]">
            Approval Outbox — HITL Review
          </p>
          <p className="text-[14px] text-[#52525B]">
            Budi Pratama · JATA Studio · WhatsApp Adapter
          </p>
        </div>
        <span
          className="rounded-md px-2.5 py-1 text-[13px] font-medium"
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
            ? "Approved & Queued"
            : status === "rejected"
              ? "Rejected"
              : "Pending Approval"}
        </span>
      </div>

      <div className="ui-divider grid gap-3 pt-4 sm:grid-cols-2">
        <div className="rounded-lg bg-[#F4F4F5] p-3">
          <p className="text-[13px] text-[#52525B]">AI Draft Offer</p>
          <p className="tabular mt-0.5 text-[15px] font-semibold text-[#09090B]">
            Growth Plan · Rp 2.125.000
          </p>
          <p className="text-[13px] text-[#3F3F46]">Diskon 15% (Max 15%)</p>
        </div>

        <div className="rounded-lg bg-[#ECFDF5] p-3">
          <p className="text-[13px] text-[#065F46]">Guardrail Check</p>
          <p className="mt-0.5 text-[15px] font-semibold text-[#065F46]">
            PASSED
          </p>
          <p className="tabular text-[13px] text-[#047857]">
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
            className="ui-field w-full bg-[#FAFAFA] p-3 text-[14px] text-[#09090B]"
          />
        ) : (
          <div className="rounded-lg bg-[#F8FAFC] p-3 text-[14px] text-[#09090B]">
            {draftText}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setStatus("approved");
          }}
          className="btn-press rounded-md bg-[#09090B] px-4 py-2 text-[14px] font-medium text-white hover:bg-[#18181B]"
        >
          Approve &amp; Send
        </button>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="btn-press rounded-md bg-[#F4F4F5] px-4 py-2 text-[14px] font-medium text-[#09090B] hover:bg-[#E2E8F0]"
        >
          {editing ? "Simpan Teks" : "Edit Draft"}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setStatus("rejected");
          }}
          className="btn-press rounded-md bg-[#FEF2F2] px-4 py-2 text-[14px] font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
        >
          Reject
        </button>
      </div>
    </div>
  );
}
