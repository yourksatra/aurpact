import { cn } from "@/lib/utils";

export interface ChannelStatItem {
  key: string;
  label: string;
  count: number;
  pct: number;
  isTop?: boolean;
}

export function ChannelDistributionCard({
  title = "Distribusi Kanal",
  channels,
  highlight,
  className,
}: {
  title?: string;
  channels: ChannelStatItem[];
  highlight?: {
    label: string;
    value: string;
    description?: string;
  };
  className?: string;
}) {
  return (
    <section
      data-surface="light"
      className={cn(
        "flex flex-col justify-between rounded-[22px] border border-[#C8D0D8] bg-[#DDE3E8] p-5 text-[#1F242A]",
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
            {title}
          </h3>
          <span className="rounded-full bg-[#F8F000] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F242A]">
            Aktif
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {channels.map((ch) => {
            const pct = Math.max(0, Math.min(100, Math.round(ch.pct)));
            return (
              <div key={ch.key}>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 rounded-full",
                        ch.isTop ? "bg-[#F8F000] ring-1 ring-[#1F242A]" : "bg-[#2E343B]"
                      )}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[#1F242A]">{ch.label}</span>
                  </div>
                  <span className="tabular-nums text-[12px] font-semibold text-[#1F242A]">
                    {ch.count} ({pct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/80">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      ch.isTop ? "bg-[#F8F000]" : "bg-[#2E343B]"
                    )}
                    style={{ width: `${Math.max(pct, ch.count > 0 ? 6 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {highlight ? (
        <div className="mt-5 rounded-[18px] bg-white p-4">
          <p className="text-[11px] font-semibold tracking-wide text-[#525A62] uppercase">
            {highlight.label}
          </p>
          <p className="mt-1 tabular-nums text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#1F242A]">
            {highlight.value}
          </p>
          {highlight.description ? (
            <p className="mt-1 text-[12px] text-[#525A62]">{highlight.description}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
