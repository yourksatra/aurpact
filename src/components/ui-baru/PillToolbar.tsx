"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

type CircleVariant = "mist" | "dark" | "yellow" | "white";

const circleVariantClasses: Record<CircleVariant, string> = {
  mist: "bg-[#DDE3E8] text-[#1F242A] border border-[#C8D0D8] hover:bg-[#D2DAE0]",
  dark: "bg-[#2E343B] text-white border border-[#2E343B] hover:bg-[#363D45]",
  yellow: "bg-[#F8F000] text-[#1F242A] border border-[#F8F000] hover:bg-[#EAE200]",
  white: "bg-white text-[#1F242A] border border-[#C8D0D8] hover:bg-[#DDE3E8]",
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
        "inline-flex flex-wrap items-center gap-1 rounded-full border border-[#C8D0D8] bg-[#DDE3E8] p-1",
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
                ? "bg-white text-[#1F242A] shadow-xs"
                : "text-[#525A62] hover:text-[#1F242A]"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 tabular-nums text-[11px] leading-none font-semibold",
                  active
                    ? "bg-[#F8F000] text-[#1F242A]"
                    : "bg-[#C8D0D8]/70 text-[#1F242A]"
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
