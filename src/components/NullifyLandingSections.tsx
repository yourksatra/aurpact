"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileCheck,
  History,
  MessageSquare,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AurpactMark } from "@/components/AurpactMark";
import { demoOffer, type OutboxScreen, OutboxMonitorDemo, SimulatorMonitorDemo } from "@/components/NullifyMonitor";

const WORKFLOW_CARDS = [
  {
    title: "Catat & kenali niat.",
    desc: "Pesan WhatsApp, email, atau IG langsung masuk sebagai lead dengan niat harga, negosiasi, atau closing.",
    visual: (
      <div className="@container grid aspect-square w-full grid-rows-[1fr_auto] gap-3 overflow-hidden rounded-[16px] bg-white p-4 shadow-[0_2px_29px_rgba(0,0,0,0.04)]">
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="aspect-square w-[min(54cqw,176px)] rounded-full opacity-90"
            style={{
              background:
                "conic-gradient(from 210deg, #ff99a6, #c973f0, #3b82f6, #7dd3fc, #ffd2c1, #ff99a6)",
              filter: "blur(2px)",
            }}
          />
          <div className="absolute flex size-[min(26cqw,76px)] items-center justify-center rounded-[18px] bg-white shadow-[0_14px_34px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.06]">
            <AurpactMark size={48} alt="" className="size-[65%] rounded-[10px]" />
          </div>
          <span className="absolute left-[5%] top-[8%] inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black shadow-md ring-1 ring-black/5">
            WA
          </span>
          <span className="absolute right-[4%] top-[22%] inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black shadow-md ring-1 ring-black/5">
            Email
          </span>
          <span className="absolute bottom-[9%] left-[10%] inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black shadow-md ring-1 ring-black/5">
            IG
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-full border border-[#2e78e6]/30 bg-white px-3 py-2 text-[12px] shadow-sm">
          <span className="flex items-center gap-2 truncate text-[#636367]">
            <Search size={13} className="shrink-0 text-[#2e78e6]" aria-hidden="true" />
            Budi minta diskon 20%...
          </span>
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e8f1ff] text-[#2e78e6]">
            <ArrowRight size={12} aria-hidden="true" />
          </span>
        </div>
      </div>
    ),
  },
  {
    title: "Workspace siap audit.",
    desc: "Pantau seluruh 8 tahap pipeline dari lead baru sampai won dalam satu layar yang rapi dan cepat.",
    visual: (
      <div className="relative flex aspect-square w-full flex-col justify-between overflow-hidden rounded-[16px] bg-[#09090b] p-6 text-white shadow-[0_2px_29px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-white">Pipeline workspace</span>
          <span className="rounded-full bg-[#2e78e6] px-2.5 py-0.5 text-[10px] font-semibold">
            8 leads
          </span>
        </div>
        <div className="space-y-3">
          {[
            { label: "Baru & Kontak", pct: 25, color: "bg-white" },
            { label: "Kualifikasi", pct: 13, color: "bg-[#60a5fa]" },
            { label: "Negosiasi", pct: 37, color: "bg-[#2e78e6]" },
            { label: "WON", pct: 13, color: "bg-[#10b981]" },
          ].map((row) => (
            <div key={row.label}>
              <div className="mb-1 flex justify-between text-[11px] text-[#cbd5e1]">
                <span>{row.label}</span>
                <span className="tabular-nums font-semibold text-white">{row.pct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div className={`h-full rounded-full ${row.color}`} style={{ width: `${row.pct * 2.1}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-[#cbd5e1]">
          <span>Seed workspace</span>
          <span className="font-semibold text-[#60a5fa]">8 tahap</span>
        </div>
      </div>
    ),
  },
  {
    title: "Aturan katalog tegas.",
    desc: "Setiap produk menyimpan harga normal, harga minimum, dan diskon maksimum yang langsung dicek di database.",
    visual: (
      <div
        className="flex aspect-square w-full flex-col justify-center overflow-hidden rounded-[16px] p-6 shadow-[0_2px_29px_rgba(0,0,0,0.04)]"
        style={{
          background:
            "linear-gradient(145deg, #b8e8ff 0%, #c8d8ff 48%, #ffc8cf 100%)",
        }}
      >
        <div className="rounded-[14px] border border-white/80 bg-white/92 p-4 shadow-lg backdrop-blur">
          <div className="flex items-center justify-between text-[12px] font-semibold text-black">
            <span>Katalog Produk</span>
            <span className="text-[10.5px] text-[#2e78e6]">2 aktif</span>
          </div>
          <div className="mt-3 divide-y divide-black/[0.06] text-[11.5px]">
            <div className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-semibold text-black">Growth Plan</p>
                <p className="text-[10px] text-[#636367] tabular-nums">Min Rp 2.000.000</p>
              </div>
              <span className="rounded-full bg-[#e8f1ff] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#195dc1] tabular-nums">
                ≤ 15%
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-semibold text-black">Enterprise Setup</p>
                <p className="text-[10px] text-[#636367] tabular-nums">Min Rp 9.000.000</p>
              </div>
              <span className="rounded-full bg-[#e8f1ff] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#195dc1] tabular-nums">
                ≤ 10%
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    title: "Satu pintu sebelum kirim.",
    desc: "Owner memeriksa aiBody vs body hasil edit, lalu menekan Setujui sebelum balasan menyentuh pelanggan.",
    visual: (
      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[16px] bg-white p-6 shadow-[0_2px_29px_rgba(0,0,0,0.04)]">
        <div className="w-full max-w-[230px] overflow-hidden rounded-[28px] border-[6px] border-[#0a0a0c] bg-[#f8fafc] shadow-xl">
          <div
            className="flex flex-col gap-2.5 p-4"
            style={{
              background: "linear-gradient(160deg, #ffdee4 0%, #e7e5ff 55%, #d6f0ff 100%)",
            }}
          >
            <div className="rounded-[12px] bg-white/95 p-3 shadow-sm">
              <p className="text-[10px] font-semibold text-[#2e78e6]">Approval Outbox</p>
              <p className="mt-1 text-[11px] font-semibold text-black">Budi Pratama</p>
              <p className="mt-0.5 text-[10.5px] text-[#52525b] tabular-nums">Rp 2.125.000 · 15%</p>
            </div>
            <div className="rounded-[12px] bg-[#09090b] p-3 text-white shadow-sm">
              <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#34d399]">
                <CheckCircle2 size={11} aria-hidden="true" /> Disetujui Owner
              </p>
              <p className="mt-1 text-[10px] text-[#cbd5e1]">Siap dikirim via adapter kanal</p>
            </div>
          </div>
        </div>
      </div>
    ),
  },
];

export function WorkflowSlider() {
  const railRef = useRef<HTMLDivElement>(null);

  function scrollByCard(dir: -1 | 1) {
    const rail = railRef.current;
    const card = rail?.firstElementChild;
    if (!rail || !card) return;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({ left: dir * (card.clientWidth + gap), behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <section id="alur-ringkas" className="mx-auto max-w-[1270px] px-4 py-16 sm:px-8 lg:py-24">
      <div data-landing-motion="rise" className="max-w-[500px]">
        <h2 className="text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-black sm:text-[42px]">
          Dirancang rapi.
          <br />
          Siap menjaga margin.
        </h2>
        <p className="mt-4 text-[15px] leading-[1.6] text-[#636367] sm:text-[16px]">
          Aurpact bukan sekadar chatbot — <strong className="font-semibold text-black">setiap penawaran melewati aturan harga</strong>, tinjauan manusia, dan jejak audit yang bisa Anda percaya.
        </p>
      </div>

      <div
        ref={railRef}
        data-landing-motion="slide"
        className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:gap-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {WORKFLOW_CARDS.map((card) => (
          <article key={card.title} className="w-[min(83%,360px)] shrink-0 snap-start sm:w-[340px]">
            {card.visual}
            <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.01em] text-black">
              {card.title}
            </h3>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#636367]">{card.desc}</p>
          </article>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          aria-label="Geser kartu sebelumnya"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#195dc1] bg-[#2e78e6] text-white transition-transform hover:scale-105"
        >
          <ArrowLeft size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          aria-label="Geser kartu berikutnya"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#195dc1] bg-[#2e78e6] text-white transition-transform hover:scale-105"
        >
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

const TABS = [
  {
    id: "guardrail",
    label: "Guardrail Harga",
    icon: Zap,
    desc: "Tolak permintaan diskon di luar batas katalog sebelum draf keluar ke pelanggan.",
    title: "Batas katalog aktif",
    colA: "Produk",
    colB: "Min Harga",
    colC: "Maks Diskon",
    rows: [
      ["Growth Plan", "Rp 2.000.000", "15%"],
      ["Enterprise Setup", "Rp 9.000.000", "10%"],
      ["Tawaran Budi", "Rp 2.000.000", "20% ❌"],
    ],
  },
  {
    id: "outbox",
    label: "Approval Outbox",
    icon: FileCheck,
    desc: "Bandingkan draf AI asli dengan edit pemilik workspace sebelum dikirim ke kanal.",
    title: "Antrean persetujuan",
    colA: "Lead",
    colB: "Tawaran",
    colC: "Status",
    rows: [
      ["Budi Pratama", "Rp 2.125.000", "Tinjau"],
      ["Dewi Lestari", "Rp 2.500.000", "Draf"],
      ["Rina Kartika", "Rp 12.000.000", "Disetujui"],
    ],
  },
  {
    id: "brain",
    label: "Dealing Brain",
    icon: Sparkles,
    desc: "Klasifikasi niat pelanggan secara deterministik dan arahkan ke tahap percakapan yang tepat.",
    title: "Klasifikasi niat chat",
    colA: "Pesan",
    colB: "Niat",
    colC: "Tahap",
    rows: [
      ["Bisa kurang 20%?", "objection", "Negosiasi"],
      ["Berapa harganya?", "price", "Solusi"],
      ["Oke kirim invoice", "close", "Penutupan"],
    ],
  },
  {
    id: "audit",
    label: "Riwayat & Audit",
    icon: History,
    desc: "Catatan internal, perubahan edit-rate, dan webhook pembayaran terekam utuh di PostgreSQL.",
    title: "Jejak aktivitas",
    colA: "Aktivitas",
    colB: "Sumber",
    colC: "Hasil",
    rows: [
      ["Mock payment paid", "Webhook", "WON"],
      ["Edit draf owner", "Outbox", "Tercatat"],
      ["Impor CSV lead", "Dedup", "Berhasil"],
    ],
  },
] as const;

export function FeatureTabsShowcase() {
  const [activeId, setActiveId] = useState<(typeof TABS)[number]["id"]>("guardrail");
  const active = TABS.find((t) => t.id === activeId) ?? TABS[0];

  return (
    <div data-landing-motion="screen" className="mt-12 grid items-stretch gap-6 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-10">
      <div className="flex flex-col gap-3" role="tablist" aria-label="Kapabilitas Aurpact">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(tab.id)}
              className={`rounded-[14px] border px-5 py-4 text-left transition-colors ${
                selected
                  ? "border-[#2e78e6] bg-[#f8f9fc]"
                  : "border-black/[0.08] bg-white/60 hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-2.5 text-[15px] font-semibold text-black">
                <Icon
                  size={16}
                  className={selected ? "text-black" : "text-[#636367]"}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
              </div>
              {selected && (
                <p className="mt-2 text-[14px] leading-[1.55] text-[#636367]">{tab.desc}</p>
              )}
            </button>
          );
        })}
      </div>

      <div
        className="relative flex min-h-[280px] min-w-0 items-center justify-center overflow-hidden rounded-[20px] p-3 sm:min-h-[340px] sm:p-10"
        style={{
          background:
            "radial-gradient(circle at 18% 16%, #45c7ff 0%, rgba(69,199,255,0) 50%), radial-gradient(circle at 86% 18%, #1d74ff 0%, rgba(29,116,255,0) 52%), radial-gradient(circle at 18% 92%, #ff9ea8 0%, rgba(255,158,168,0) 58%), radial-gradient(circle at 86% 88%, #c986f5 0%, rgba(201,134,245,0) 50%), linear-gradient(135deg, #5ccdff 0%, #9ab4ff 48%, #ffae9e 100%)",
        }}
      >
        <div className="relative w-full max-w-[460px] pt-10">
          <div
            aria-hidden="true"
            className="mx-auto h-10 w-[82%] -mb-5 rounded-t-[16px] border border-white/50 bg-white/35 backdrop-blur-md"
          />
          <div
            aria-hidden="true"
            className="mx-auto h-10 w-[91%] -mb-5 rounded-t-[16px] border border-white/60 bg-white/55 backdrop-blur-md"
          />

          <div
            key={active.id}
            className="answer-swap relative rounded-[16px] border border-white/80 bg-white/88 p-5 shadow-[0_24px_50px_-20px_rgba(15,23,42,0.22)] backdrop-blur-xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-black">{active.title}</h3>
              <span className="text-[12px] font-medium text-[#2e78e6]">Data contoh</span>
            </div>

            <div className="mt-4">
              <table className="w-full table-fixed text-left text-[12px] [overflow-wrap:anywhere] sm:text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[#71717a]">
                    <th className="pb-2.5 font-medium">{active.colA}</th>
                    <th className="pb-2.5 font-medium">{active.colB}</th>
                    <th className="pb-2.5 text-right font-medium">{active.colC}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {active.rows.map(([a, b, c]) => (
                    <tr key={a}>
                      <td className="py-3 font-medium text-[#18181b]">{a}</td>
                      <td className="py-3 text-[#52525b] tabular-nums">{b}</td>
                      <td
                        className={`py-3 text-right font-semibold tabular-nums ${
                          c.includes("❌")
                            ? "text-[#b91c1c]"
                            : c === "WON" || c === "Disetujui" || c === "Berhasil"
                              ? "text-[#059669]"
                              : "text-[#2e78e6]"
                        }`}
                      >
                        {c}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function useDemoState<T>(initial: T) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function resetOnDesktop() {
      if (desktop.matches) setValue(initial);
    }
    desktop.addEventListener("change", resetOnDesktop);
    return () => desktop.removeEventListener("change", resetOnDesktop);
  }, [initial]);
  return [value, setValue] as const;
}

export function SplitSimulatorShowcase() {
  const [discount, setDiscount] = useDemoState(20);
  const offer = demoOffer(discount);

  return (
    <section id="simulator" aria-labelledby="simulator-title" className="overflow-x-clip py-16 lg:py-24">
      <div className="landing-split mx-auto grid max-w-[1270px] items-center gap-8 px-4 sm:px-8">
        <div data-landing-motion="rise" className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#2563EB]/40 bg-[#DBEAFE]/50 px-3 py-1.5 text-xs font-medium text-[#1D4ED8]">
            <Sparkles size={14} aria-hidden="true" /> Simulator
          </span>
          <h2 id="simulator-title" className="mt-5 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-black sm:text-[42px]">
            Uji tawaran balik dalam hitungan detik
          </h2>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-[1.6] text-[#636367]">
            Budi meminta diskon 20% untuk Growth Plan seharga Rp 2.500.000.{" "}
            <span className="hidden lg:inline">Batas diskon di katalog hanya 15%. Aurpact menolak permintaan itu dan menyarankan harga Rp 2.125.000.</span>
            <span className="lg:hidden">Geser diskon untuk melihat harga dan keputusan katalog.</span>
          </p>

          <div className="mt-6 rounded-[16px] border border-[#E2E8F0] bg-white p-4 sm:p-5 lg:hidden">
            <div className="flex items-center justify-between gap-3 text-sm">
              <label htmlFor="discount-slider" className="font-semibold text-black">Diskon tawaran balik</label>
              <span className="shrink-0 tabular-nums font-semibold text-[#1D4ED8]">{discount}%</span>
            </div>
            <input
              id="discount-slider"
              type="range"
              min={0}
              max={30}
              value={discount}
              aria-valuetext={`${discount} persen`}
              onChange={event => setDiscount(Number(event.target.value))}
              className="mt-2 h-10 w-full cursor-pointer accent-[#2563EB]"
            />
            <div className="flex justify-between text-xs text-[#636367] tabular-nums">
              <span>0%</span><span>Batas 15%</span><span>30%</span>
            </div>
            <output htmlFor="discount-slider" aria-live="polite" className={`mt-4 block rounded-[10px] px-3 py-2 text-sm font-semibold tabular-nums ${offer.allowed ? "bg-[#D1FAE5] text-[#065F46]" : "bg-[#FEE2E2] text-[#991B1B]"}`}>
              {offer.priceLabel} · {offer.allowed ? "Sesuai katalog" : "Ditolak"}
            </output>
          </div>
          <Link href="/login" className="mt-4 inline-flex min-h-10 items-center gap-2 font-semibold lg:hidden text-[#1D4ED8] underline-offset-4 hover:underline">
            Masuk Workspace <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div data-landing-motion="screen" className="min-w-0">
          <SimulatorMonitorDemo allowed={offer.allowed} />
        </div>
      </div>
    </section>
  );
}

export function SplitOutboxShowcase() {
  const [screen, setScreen] = useDemoState<OutboxScreen>("outbox");

  return (
    <section id="alur" aria-labelledby="outbox-title" className="overflow-x-clip py-16 lg:py-24">
      <div className="landing-split mx-auto grid max-w-[1270px] items-center gap-8 px-4 sm:px-8">
        <div data-landing-motion="rise" className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#2563EB]/40 bg-[#DBEAFE]/50 px-3 py-1.5 text-xs font-medium text-[#1D4ED8]">
            <ShieldCheck size={14} aria-hidden="true" /> Approval Outbox
          </span>
          <h2 id="outbox-title" className="mt-5 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-black sm:text-[42px]">
            Pusat kendali setiap balasan keluar
          </h2>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-[1.6] text-[#636367]">
            Pemilik workspace bisa membandingkan draf AI dengan hasil suntingannya sebelum menyetujui balasan untuk Budi.{" "}
            <span className="lg:hidden">Coba setujui draf, lalu simulasikan pembayaran.</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[16px] bg-white p-4 text-sm lg:hidden">
            <p aria-live="polite" className="w-full text-[#3F3F46]">
              {screen === "outbox" ? "Draf menunggu tinjauan owner."
                : screen === "sent" ? "Contoh draf berstatus Terkirim di Approval Outbox."
                  : "Contoh penawaran berstatus Lunas di workspace lokal."}
            </p>
            <button
              type="button"
              onClick={() => setScreen(screen === "outbox" ? "sent" : screen === "sent" ? "paid" : "outbox")}
              className="min-h-11 rounded-full bg-[#2563EB] px-4 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {screen === "outbox" ? "Setujui & kirim mock" : screen === "sent" ? "Simulasi bayar" : "Ulangi demo"}
            </button>
          </div>
          <Link href="/signup" className="mt-4 inline-flex min-h-10 items-center gap-2 font-semibold lg:hidden text-[#1D4ED8] underline-offset-4 hover:underline">
            Daftar Workspace <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div data-landing-motion="screen" className="min-w-0">
          <OutboxMonitorDemo screen={screen} />
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "Bisakah setiap produk punya batas diskon sendiri?",
    a: "Bisa. Setiap produk memiliki harga dasar, harga minimum, dan persentase diskon maksimal. Penawaran harus memenuhi kedua batas tersebut sebelum lolos guardrail.",
  },
  {
    q: "Apakah demo mengirim pesan ke pelanggan saya?",
    a: "Semua percakapan di landing page memakai data seed dari workspace lokal. Anda bebas menguji tawaran dan alur Outbox tanpa menghubungi pelanggan atau membuat tagihan.",
  },
  {
    q: "Apakah Rp 2.500.000 itu harga layanan Aurpact?",
    a: "Angka itu adalah harga produk contoh (Growth Plan) dalam simulasi. Untuk penawaran layanan Aurpact, diskusikan katalog dan alur tim Anda dengan Auren via WhatsApp.",
  },
  {
    q: "Apa yang perlu saya siapkan untuk memakai Aurpact?",
    a: "Siapkan satu produk utama, harga jual, batas diskon, dan contoh chat yang sering ditanyakan pelanggan. Itu sudah cukup untuk menyusun aturan awal workspace.",
  },
] as const;

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section id="faq" className="mx-auto max-w-[1270px] px-4 py-16 sm:px-8 lg:py-20">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
        <div data-landing-motion="rise">
          <h2 className="text-[30px] font-medium leading-[1.15] tracking-[-0.03em] text-black sm:text-[38px]">
            Pertanyaan umum
          </h2>
          <p className="mt-3 max-w-[38ch] text-[15px] leading-[1.6] text-[#636367]">
            Ringkasan cara kerja guardrail, data simulasi, dan persiapan sebelum memasang Aurpact di tim penjualan Anda.
          </p>
        </div>
        <div data-landing-motion="screen" className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = idx === openIdx;
            return (
              <div
                key={item.q}
                className={`rounded-[16px] border transition-colors ${
                  isOpen ? "border-[#2e78e6]/50 bg-white" : "border-black/[0.08] bg-white/70"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-black"
                >
                  <span>{item.q}</span>
                  <span className="text-[#2e78e6]">{isOpen ? "−" : "+"}</span>
                </button>
                {isOpen && (
                  <p className="px-5 pb-5 text-[14.5px] leading-[1.6] text-[#636367]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function CtaWaForm() {
  const [msg, setMsg] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text =
      msg.trim() ||
      "Halo Auren, saya ingin membahas katalog, guardrail diskon, dan layanan Aurpact untuk tim saya.";
    window.open(
      `https://wa.me/6281930383099?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="relative flex w-full max-w-[400px] flex-wrap items-center gap-2 rounded-[12px] border border-black/[0.12] bg-white p-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
    >
      <input
        type="text"
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        placeholder="Nama bisnis atau produk"
        aria-label="Pesan singkat untuk WhatsApp Auren"
        className="h-9 min-w-0 flex-[1_1_228px] bg-transparent px-3 text-[13.5px] text-black placeholder:text-[#8c8c94] focus:outline-none"
      />
      <button
        type="submit"
        className="inline-flex h-9 shrink-0 items-center justify-center rounded-[9px] max-sm:w-full border border-[#195dc1] bg-[#2e78e6] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2367ce]"
      >
        Chat WA
      </button>
    </form>
  );
}

export function BentoFeatureGrid() {
  return (
    <section id="fitur" className="mx-auto max-w-[1270px] px-4 py-12 sm:px-8 lg:py-20">
      <h2 data-landing-motion="rise" className="text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-black sm:text-[42px]">
        Dibangun untuk kontrol.
      </h2>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.45fr]">
        {/* Row 1 Col 1-2 */}
        <article data-landing-motion="tile" className="flex flex-col justify-between overflow-hidden rounded-[16px] bg-white p-6 shadow-[0_2px_29px_rgba(0,0,0,0.03)] lg:col-span-2">
          <h3 className="max-w-[18ch] text-[22px] font-semibold leading-[1.2] tracking-[-0.02em] text-black">
            Satukan semua kanal lead ke satu jalur
          </h3>
          <div className="relative mt-6 flex h-[156px] items-center justify-between gap-2 overflow-hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 420 150"
              className="absolute inset-0 h-full w-full text-black/[0.08]"
              fill="none"
            >
              <path d="M40 120 Q 150 20, 340 66" stroke="currentColor" strokeWidth="1.5" />
              <path d="M90 36 Q 210 110, 340 66" stroke="currentColor" strokeWidth="1.5" />
              <path d="M180 122 Q 260 60, 340 66" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div className="relative z-10 flex flex-wrap gap-3">
              {["WA", "IG", "Email", "CSV"].map((ch, i) => (
                <span
                  key={ch}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f1ef] text-[11px] font-semibold text-black ring-1 ring-black/[0.08] ${
                    i % 2 === 1 ? "mt-8" : ""
                  }`}
                >
                  {ch}
                </span>
              ))}
            </div>
            <div className="relative z-10 flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#6d8cff]/30 ring-1 ring-[#2e78e6]/30">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#195dc1] shadow-md">
                Owner
              </div>
            </div>
          </div>
        </article>

        {/* Row 1 Col 3 - Vibrant gradient logo card */}
        <article
          data-landing-motion="tile"
          className="flex aspect-square items-center justify-center overflow-hidden rounded-[16px] shadow-[0_2px_29px_rgba(0,0,0,0.03)]"
          style={{
            background:
              "radial-gradient(circle at 22% 20%, #ff8fa3 0%, rgba(255,143,163,0) 56%), radial-gradient(circle at 18% 82%, #fe8d4f 0%, rgba(254,141,79,0) 52%), radial-gradient(circle at 86% 24%, #024eed 0%, rgba(2,78,237,0) 55%), linear-gradient(135deg, #c973f0 0%, #2e78e6 60%, #ff99a6 100%)",
          }}
        >
          <div className="flex h-[88px] w-[88px] items-center justify-center rounded-[22px] border border-white/50 bg-white/25 shadow-[0_20px_40px_rgba(0,0,0,0.12)] backdrop-blur-md">
            <AurpactMark size={50} alt="Logo Aurpact" className="rounded-[12px]" />
          </div>
        </article>

        {/* Row 1-2 Col 4 - Tall guardrail bolt card */}
        <article data-landing-motion="tile" className="flex flex-col justify-between overflow-hidden rounded-[16px] bg-white p-6 shadow-[0_2px_29px_rgba(0,0,0,0.03)] md:row-span-2 lg:row-span-2">
          <div>
            <h3 className="text-[20px] font-semibold tracking-[-0.015em] text-black">
              Guardrail real-time
            </h3>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#636367]">
              Tolak diskon di luar batas katalog dalam milidetik sebelum draf sampai ke pelanggan.
            </p>
          </div>

          <div className="relative mt-6 flex flex-1 flex-col items-center justify-center gap-3 md:my-6">
            <div
              aria-hidden="true"
              className="absolute size-36 rounded-full opacity-35 blur-2xl md:size-48"
              style={{
                background:
                  "linear-gradient(135deg, #ff99a6 0%, #c973f0 48%, #2e78e6 100%)",
              }}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 180 220"
              className="relative h-auto w-[min(46%,180px)] md:w-[180px] drop-shadow-[0_22px_34px_rgba(2,78,237,0.28)]"
            >
              <defs>
                <linearGradient id="aurpact-bolt" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fe8d4f" />
                  <stop offset="35%" stopColor="#ff99a6" />
                  <stop offset="68%" stopColor="#c973f0" />
                  <stop offset="100%" stopColor="#024eed" />
                </linearGradient>
              </defs>
              <path
                d="M108 14 L26 122 H84 L70 206 L154 96 H98 L108 14 Z"
                fill="url(#aurpact-bolt)"
                stroke="#195dc1"
                strokeWidth="7"
                strokeLinejoin="round"
              />
            </svg>
            <div className="relative flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-[12px] font-semibold shadow-sm tabular-nums">
              <ShieldAlert size={13} className="text-[#b91c1c]" aria-hidden="true" />
              20% ditolak · Maks 15%
            </div>
          </div>
        </article>

        {/* Row 2 Col 1 - Giant gradient metric */}
        <article data-landing-motion="tile" className="flex aspect-square flex-col items-center justify-center rounded-[16px] bg-white p-6 text-center shadow-[0_2px_29px_rgba(0,0,0,0.03)]">
          <p className="nullify-gradient-text text-[64px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
            15%
          </p>
          <p className="mt-2 text-[18px] font-semibold text-black">Batas Diskon.</p>
          <p className="mt-1 text-[12.5px] text-[#636367]">Growth Plan default</p>
        </article>

        {/* Row 2 Col 2-3 - Icon grid integrations */}
        <article data-landing-motion="tile" className="flex flex-col justify-between overflow-hidden rounded-[16px] bg-white p-6 shadow-[0_2px_29px_rgba(0,0,0,0.03)] lg:col-span-2">
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {[
              MessageSquare,
              ShieldCheck,
              FileCheck,
              BarChart3,
              Search,
              Sparkles,
              History,
              CheckCircle2,
              Zap,
              ShieldAlert,
              MessageSquare,
              ShieldCheck,
            ].map((Icon, i) => (
              <div
                key={i}
                className="flex aspect-square items-center justify-center rounded-full border border-black/[0.07] bg-[#faf9f8] text-[#1f2937]"
              >
                <Icon size={17} aria-hidden="true" />
              </div>
            ))}
          </div>
          <div className="mt-6">
            <h3 className="text-[20px] font-semibold tracking-[-0.015em] text-black">
              Adapter kanal &amp; pembayaran
            </h3>
            <p className="mt-1 text-[14px] text-[#636367]">
              Uji end-to-end dengan mock adapter, siap dihubungkan ke kanal produksi Anda.
            </p>
          </div>
        </article>
      </div>

      {/* Tabs + stacked frosted cards */}
      <FeatureTabsShowcase />

      {/* 4-column hairline compact strip */}
      <div data-landing-motion="rise" className="mt-14 grid gap-8 border-t border-black/10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: ShieldCheck,
            title: "Guardrail Database",
            body: "Harga minimum dan batas diskon diperiksa di server dari data produk PostgreSQL.",
          },
          {
            icon: FileCheck,
            title: "Approval Outbox HITL",
            body: "Bandingkan draf AI vs editan manusia dan catat edit-rate di setiap persetujuan.",
          },
          {
            icon: BarChart3,
            title: "Pipeline 8 Tahap",
            body: "Pantau alur lead dari new, qualifying, negotiating, hingga won atau lost.",
          },
          {
            icon: CheckCircle2,
            title: "Webhook Idempoten",
            body: "Simulasi pembayaran memicu status paid dan won secara aman tanpa duplikasi.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title}>
              <h3 className="flex items-center gap-2 text-[15px] font-semibold text-black">
                <Icon size={16} className="text-[#27272a]" aria-hidden="true" />
                {item.title}
              </h3>
              <p className="mt-2 text-[13.5px] leading-[1.55] text-[#636367]">{item.body}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
