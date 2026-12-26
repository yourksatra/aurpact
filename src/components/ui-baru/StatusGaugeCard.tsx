import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatusGaugeCard({
  title,
  valuePct,
  subtitle,
  accentColor = "#F8F000",
  trackColor = "#2E343B",
  footer,
  className,
}: {
  title: string;
  valuePct: number;
  subtitle?: string;
  accentColor?: string;
  trackColor?: string;
  footer?: ReactNode;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(valuePct)));
  const radius = 76;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      data-surface="light"
      className={cn(
        "flex flex-col justify-between rounded-[22px] border border-[#C8D0D8] bg-[#DDE3E8] p-5 text-[#1F242A]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
          {title}
        </h3>
        <span className="rounded-full bg-white/80 px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-[#1F242A]">
          {clamped}%
        </span>
      </div>

      <div className="relative mx-auto mt-3 flex w-full max-w-[220px] flex-col items-center">
        <svg
          viewBox="0 0 200 112"
          className="w-full overflow-visible"
          role="img"
          aria-label={`${title}: ${clamped}%`}
        >
          <path
            d="M 24 98 A 76 76 0 0 1 176 98"
            fill="none"
            stroke={trackColor}
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M 24 98 A 76 76 0 0 1 176 98"
            fill="none"
            stroke={accentColor}
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>

        <div className="-mt-10 text-center">
          <div className="tabular-nums text-[36px] leading-none font-semibold tracking-[-0.03em] text-[#1F242A]">
            {clamped}%
          </div>
          {subtitle ? (
            <p className="mt-1.5 text-[12px] font-medium text-[#525A62]">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>

      {footer ? (
        <div className="mt-4 border-t border-[#C8D0D8] pt-3 text-[12px] text-[#525A62]">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
