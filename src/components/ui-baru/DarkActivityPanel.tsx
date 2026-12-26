"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type DarkActivityTone = "lime" | "yellow" | "neutral" | "danger";

export interface DarkActivityItem {
  id: string;
  title: string;
  subtitle?: string;
  timestamp: string;
  rightLabel: string;
  rightTone?: DarkActivityTone;
  icon?: ReactNode;
  initials?: string;
}

const pillToneClasses: Record<DarkActivityTone, string> = {
  lime: "bg-[#DDF2B5] text-[#2D4711]",
  yellow: "bg-[#F8F000] text-[#1F242A]",
  neutral: "bg-[#4F565E] text-[#CBD5E1]",
  danger: "bg-[#FEE2E2] text-[#991B1B]",
};

export function DarkActivityPanel({
  title,
  counter,
  items,
  emptyText = "Belum ada aktivitas terbaru.",
  onItemClick,
  className,
}: {
  title: string;
  counter?: string;
  items: DarkActivityItem[];
  emptyText?: string;
  onItemClick?: (item: DarkActivityItem) => void;
  className?: string;
}) {
  return (
    <section
      data-surface="dark"
      className={cn(
        "flex flex-col rounded-[22px] bg-[#2E343B] p-5 text-white",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-white">
          {title}
        </h3>
        {counter ? (
          <span className="rounded-full bg-[#363D45] px-3 py-1 tabular-nums text-[12px] font-semibold text-[#F8F000]">
            {counter}
          </span>
        ) : null}
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-[16px] bg-[#363D45] px-4 py-6 text-center text-[13px] text-[#CBD5E1]">
          {emptyText}
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {items.map((item) => {
            const interactive = Boolean(onItemClick);
            const RowTag = interactive ? "button" : "div";

            return (
              <li key={item.id}>
                <RowTag
                  type={interactive ? "button" : undefined}
                  onClick={interactive ? () => onItemClick?.(item) : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-[16px] bg-[#363D45] px-3.5 py-2.5 text-left transition-colors",
                    interactive && "cursor-pointer hover:bg-[#3E464F]"
                  )}
                >
                  {item.icon ? (
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2E343B] text-[#F8F000]">
                      {item.icon}
                    </span>
                  ) : null}
                  {item.initials ? (
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4F565E] text-[11px] font-semibold text-white">
                      {item.initials}
                    </span>
                  ) : null}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="truncate text-[12px] text-[#CBD5E1]">
                      {item.subtitle ? `${item.subtitle} · ${item.timestamp}` : item.timestamp}
                    </p>
                  </div>

                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 tabular-nums text-[11px] font-semibold whitespace-nowrap",
                      pillToneClasses[item.rightTone ?? "neutral"]
                    )}
                  >
                    {item.rightLabel}
                  </span>
                </RowTag>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
