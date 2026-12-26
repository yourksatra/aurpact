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
  lime: { wrap: "bg-[#DDF2B5] text-[#2D4711]", dot: "bg-[#65A30D]" },
  neutral: { wrap: "bg-[#E5E9ED] text-[#4B5563]" },
  yellow: { wrap: "bg-[#F8F000] text-[#1F242A]" },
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
          ? "border-[#C8D0D8] bg-[#DDE3E8] hover:bg-[#D2DAE0]"
          : "border-[#C8D0D8] bg-white hover:border-[#94A3B8]",
        checked && "ring-2 ring-[#1F242A]",
        className
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                isMist ? "bg-white text-[#1F242A]" : "bg-[#2E343B] text-white"
              )}
            >
              {initials}
            </span>
            <div className="min-w-0">
              {onClick ? (
                <button
                  type="button"
                  onClick={onClick}
                  className="block max-w-full truncate text-left text-[15px] font-semibold text-[#1F242A] hover:underline"
                >
                  {title}
                </button>
              ) : (
                <h3 className="truncate text-[15px] font-semibold text-[#1F242A]">
                  {title}
                </h3>
              )}
              {subtitle ? (
                <p className="truncate text-[13px] text-[#525A62]">{subtitle}</p>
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

        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[#C8D0D8]/70 pt-3.5">
          {meta.slice(0, 3).map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="truncate text-[11px] font-medium text-[#525A62]">
                {item.label}
              </dt>
              <dd className="mt-0.5 truncate tabular-nums text-[13px] font-semibold text-[#1F242A]">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#C8D0D8]/70 pt-3">
        <span className="tabular-nums text-[12px] text-[#525A62]">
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
                  ? "border-[#1F242A] bg-[#F8F000] text-[#1F242A]"
                  : "border-[#94A3B8] bg-white/80 text-transparent hover:border-[#1F242A]"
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
