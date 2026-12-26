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
  dark: "bg-[#1F242A] text-white border border-[#1F242A] hover:bg-[#2E343B]",
  yellow: "bg-[#F8F000] text-[#1F242A] border border-[#F8F000] hover:bg-[#EAE200]",
  hatched:
    "hatch-pattern bg-[#DDE3E8] text-[#1F242A] border border-[#C8D0D8] hover:bg-[#D2DAE0]",
  outline:
    "bg-transparent text-[#1F242A] border border-[#94A3B8] hover:bg-[#DDE3E8]/50",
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
      <div className="flex flex-wrap items-stretch gap-2.5 sm:flex-nowrap">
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
                isActive && "ring-2 ring-[#1F242A] ring-offset-2 ring-offset-[#DDE3E8]"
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
