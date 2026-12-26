"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

type CircleVariant = "mist" | "dark" | "yellow" | "white";

const circleVariantClasses: Record<CircleVariant, string> = {
  mist: "bg-[#F4F4F5] text-[#09090B] border border-[#E2E8F0] hover:bg-[#E2E8F0]",
  dark: "bg-[#09090B] text-white border border-[#09090B] hover:bg-[#18181B]",
  yellow: "bg-[#2563EB] text-white border border-[#2563EB] hover:bg-[#1D4ED8]",
  white: "bg-white text-[#09090B] border border-[#E2E8F0] hover:bg-[#F4F4F5]",
};

export function CircleIconButton({
  variant = "mist",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: CircleVariant;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        circleVariantClasses[variant],
        className
      )}
      {...props}
    />
  );
}

export interface PillTabItem {
  key: string;
  label: string;
  count?: number;
}

export function PillTabs({
  tabs,
  activeKey,
  onChange,
  className,
}: {
  tabs: PillTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F4F4F5] p-1",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors whitespace-nowrap",
              active
                ? "bg-white text-[#09090B] shadow-xs"
                : "text-[#52525B] hover:text-[#09090B]"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 tabular-nums text-[11px] leading-none font-semibold",
                  active
                    ? "bg-[#2563EB] text-white"
                    : "bg-[#E2E8F0] text-[#09090B]"
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function PillToolbar({
  onBack,
  backLabel = "Kembali",
  left,
  center,
  right,
  className,
}: {
  onBack?: () => void;
  backLabel?: string;
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {onBack ? (
          <CircleIconButton variant="mist" onClick={onBack} aria-label={backLabel}>
            <ArrowLeft size={16} aria-hidden="true" />
          </CircleIconButton>
        ) : null}
        {left}
      </div>
      {center ? <div className="flex flex-wrap items-center gap-2">{center}</div> : null}
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}
