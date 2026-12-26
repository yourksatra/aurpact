import { ArrowDown, FileText, MessageSquare, ShieldCheck } from "lucide-react";

export function HeroOutboxFragment() {
  return (
    <figure
      aria-label="Pratinjau Aurpact dengan data contoh"
      className="landing-enter min-w-0 rounded-[28px] bg-[#09090B] p-3 text-white sm:p-4 lg:p-5"
      style={{ animationDelay: "80ms" }}
    >
      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-2 pb-4 pt-1 text-xs font-medium text-[#CBD5E1] sm:px-3">
        <span className="inline-flex items-center gap-2 text-white">
          <span aria-hidden="true" className="size-2 rounded-full bg-[#60A5FA]" />
          Workspace Aurpact
        </span>
        <span>Simulasi · Growth Plan</span>
      </figcaption>

      <div className="space-y-2 rounded-[22px] bg-[#18181B] p-2 sm:p-3">
        <div className="landing-enter rounded-[16px] bg-white p-4 text-[#09090B] sm:p-5" style={{ animationDelay: "140ms" }}>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquare size={16} aria-hidden="true" className="text-[#2563EB]" />
            Budi Pratama · JATA Studio
          </div>
          <blockquote className="mt-2 text-sm leading-relaxed text-[#3F3F46] sm:text-base">
            “Kalau ambil Growth Plan untuk satu tim, bisa kurang 20%?”
          </blockquote>
        </div>

        <div className="landing-enter flex flex-wrap items-center justify-between gap-2 rounded-[16px] bg-[#DBEAFE] p-4 text-[#09090B] sm:px-5" style={{ animationDelay: "220ms" }}>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck size={16} aria-hidden="true" className="text-[#2563EB]" />
            Cek aturan katalog
          </span>
          <span className="text-xs font-medium tabular-nums text-[#991B1B]">20% ditolak · Batas 15%</span>
        </div>

        <div className="landing-enter rounded-[16px] bg-[#2563EB] p-4 sm:p-5" style={{ animationDelay: "300ms" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              <FileText size={16} aria-hidden="true" />
              Draf di Approval Outbox
            </span>
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#92400E]">
              Menunggu tinjauan
            </span>
          </div>
          <p className="mt-2 text-[clamp(1.625rem,4vw,2.375rem)] font-semibold leading-none tracking-tight tabular-nums">Rp 2.125.000</p>
        </div>
      </div>

      <a href="#alur" className="btn-press mx-2 mt-2 inline-flex min-h-9 items-center gap-2 text-xs font-medium text-[#DBEAFE] underline-offset-4 hover:underline">
        Ikuti prosesnya <ArrowDown size={14} aria-hidden="true" />
      </a>
    </figure>
  );
}
