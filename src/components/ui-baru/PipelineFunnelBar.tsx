"use client";

import { cn } from "@/lib/utils";

export type PipelineFunnelTone = "dark" | "yellow" | "hatched" | "outline";

export interface PipelineFunnelItem {
  key: string;
  label: string;
  count: number;
  pct: number;
  tone: PipelineFunnelTone;
}

const toneClasses: Record<PipelineFunnelTone, string> = {
  dark: "bg-[#09090B] text-white border border-[#09090B] hover:bg-[#18181B]",
  yellow: "bg-[#2563EB] text-white border border-[#2563EB] hover:bg-[#1D4ED8]",
  hatched:
    "hatch-pattern bg-[#DBEAFE] text-[#09090B] border border-[#BFDBFE] hover:bg-[#BFDBFE]/60",
  outline:
    "bg-white text-[#09090B] border border-[#CBD5E1] hover:bg-[#F4F4F5]",
};

export function PipelineFunnelBar({
  items,
  activeKey,
  onSelect,
  className,
}: {
  items: PipelineFunnelItem[];
  activeKey?: string;
  onSelect?: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <div className="flex flex-wrap items-stretch gap-2.5">
        {items.map((item) => {
          const isActive = activeKey === item.key;
          const basisPct = Math.max(item.pct, 14);
          const interactive = Boolean(onSelect);
          const Comp = interactive ? "button" : "div";

          return (
            <Comp
              key={item.key}
              type={interactive ? "button" : undefined}
              onClick={interactive ? () => onSelect?.(item.key) : undefined}
              aria-pressed={interactive ? isActive : undefined}
              style={{ flexGrow: basisPct, flexBasis: `${basisPct}%` }}
              className={cn(
                "flex min-w-[116px] flex-col justify-between rounded-full px-4 py-2.5 text-left transition-all",
                toneClasses[item.tone],
                interactive && "cursor-pointer active:scale-[0.99]",
                isActive && "ring-2 ring-[#09090B] ring-offset-2 ring-offset-[#F4F4F5]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[12px] font-medium opacity-85">
                  {item.label}
                </span>
                <span className="tabular-nums text-[12px] font-semibold">
                  {item.count}
                </span>
              </div>
              <div className="mt-0.5 tabular-nums text-[18px] leading-tight font-semibold tracking-[-0.02em]">
                {Math.round(item.pct)}%
              </div>
            </Comp>
          );
        })}
      </div>
    </div>
  );
}
