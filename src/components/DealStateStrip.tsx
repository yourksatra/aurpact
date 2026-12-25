"use client";

import { useState } from "react";

const FLOW_STAGES = ["intro", "qualify", "solution", "objection", "close"] as const;

export function DealStateStrip() {
  const [stage, setStage] = useState<(typeof FLOW_STAGES)[number]>("solution");
  const index = FLOW_STAGES.indexOf(stage);

  return (
    <div
      data-ui="deal-state-flow"
      className="ui-card flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4"
    >
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[#09090B]">
          Deal #D-1042 · CV Maju Bersama
        </p>
        <p className="mt-0.5 text-[13px] text-[#52525B]">
          Growth Plan · Rp 2.125.000 · Outbox menunggu approval owner
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {FLOW_STAGES.map((s, i) => {
          const active = i === index;
          const passed = i < index;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStage(s)}
              aria-pressed={active}
              className={`btn-press inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium ${
                active
                  ? "bg-[#2563EB] text-white"
                  : passed
                    ? "bg-[#DBEAFE] text-[#1E40AF]"
                    : "bg-[#F4F4F5] text-[#3F3F46] hover:bg-[#E4E4E7]"
              }`}
            >
              {s}
            </button>
          );
        })}
        <span className="tabular ml-1 inline-flex h-9 items-center rounded-full bg-[#FEF3C7] px-2.5 text-[13px] font-medium text-[#92400E]">
          Tahap {index + 1}/5
        </span>
      </div>
    </div>
  );
}
