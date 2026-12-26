"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type RecordStatusTone = "lime" | "neutral" | "yellow" | "danger";

export interface RecordMetaItem {
  label: string;
  value: string;
}

const statusClasses: Record<RecordStatusTone, { wrap: string; dot?: string }> = {
  lime: { wrap: "bg-[#D1FAE5] text-[#065F46]", dot: "bg-[#10B981]" },
  neutral: { wrap: "bg-[#F1F5F9] text-[#3F3F46]" },
  yellow: { wrap: "bg-[#2563EB] text-white" },
  danger: { wrap: "bg-[#FEE2E2] text-[#991B1B]" },
};

export function RecordCard({
  variant = "mist",
  initials,
  title,
  subtitle,
  statusLabel,
  statusTone = "neutral",
  meta,
  footerDate,
  checked,
  onToggle,
  onClick,
  actions,
  children,
  className,
}: {
  variant?: "mist" | "white";
  initials: string;
  title: string;
  subtitle?: string;
  statusLabel: string;
  statusTone?: RecordStatusTone;
  meta: RecordMetaItem[];
  footerDate?: string;
  checked?: boolean;
  onToggle?: () => void;
  onClick?: () => void;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const tone = statusClasses[statusTone];
  const isMist = variant === "mist";

  return (
    <article
      data-surface="light"
      className={cn(
        "flex flex-col justify-between rounded-[22px] border p-5 transition-colors",
        isMist
          ? "border-[#E2E8F0] bg-[#F4F4F5] hover:bg-[#E2E8F0]"
          : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]",
        checked && "ring-2 ring-[#09090B]",
        className
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                isMist ? "bg-white text-[#09090B]" : "bg-[#09090B] text-white"
              )}
            >
              {initials}
            </span>
            <div className="min-w-0">
              {onClick ? (
                <button
                  type="button"
                  onClick={onClick}
                  className="block max-w-full truncate text-left text-[15px] font-semibold text-[#09090B] hover:underline"
                >
                  {title}
                </button>
              ) : (
                <h3 className="truncate text-[15px] font-semibold text-[#09090B]">
                  {title}
                </h3>
              )}
              {subtitle ? (
                <p className="truncate text-[13px] text-[#52525B]">{subtitle}</p>
              ) : null}
            </div>
          </div>

          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap",
              tone.wrap
            )}
          >
            {tone.dot ? (
              <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} aria-hidden="true" />
            ) : null}
            {statusLabel}
          </span>
        </div>

        {children}

        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[#E2E8F0]/70 pt-3.5">
          {meta.slice(0, 3).map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="truncate text-[11px] font-medium text-[#52525B]">
                {item.label}
              </dt>
              <dd className="mt-0.5 truncate tabular-nums text-[13px] font-semibold text-[#09090B]">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E2E8F0]/70 pt-3">
        <span className="tabular-nums text-[12px] text-[#52525B]">
          {footerDate ?? ""}
        </span>

        <div className="flex items-center gap-2">
          {actions}
          {onToggle ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={Boolean(checked)}
              aria-label={`Pilih ${title}`}
              onClick={onToggle}
              className={cn(
                "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                checked
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-[#CBD5E1] bg-white/80 text-transparent hover:border-[#09090B]"
              )}
            >
              <Check size={14} strokeWidth={2.75} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
