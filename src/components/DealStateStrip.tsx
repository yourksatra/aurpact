"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, Inbox, LockKeyhole, MessageSquare, ReceiptText } from "lucide-react";
import { DarkActivityPanel, PipelineFunnelBar, RecordCard, StatusGaugeCard } from "@/components/ui-baru";

const scenes = [
  {
    tab: "Lead",
    title: "Pesan Budi menjadi lead.",
    body: "Aurpact mencatat Budi dari JATA Studio beserta kanal dan produk yang sedang ia tawar. Tim melihat konteksnya saat membuka percakapan.",
  },
  {
    tab: "Pipeline",
    title: "Permintaan diskon masuk negosiasi.",
    body: "Aurpact mengenali niat Budi untuk menawar dan memindahkan lead ke tahap negosiasi. Tim tahu percakapan mana yang masih perlu ditindaklanjuti.",
  },
  {
    tab: "Guardrail",
    title: "20% ditolak. 15% bisa diajukan.",
    body: "Potongan 20% membawa harga ke Rp 2.000.000, tetapi melewati batas diskon katalog. Potongan 15% menghasilkan Rp 2.125.000 dan memenuhi kedua aturan.",
  },
  {
    tab: "Outbox",
    title: "Anda meninjau draf sebelum dikirim.",
    body: "Outbox menyimpan draf AI dan versi yang diedit pemilik workspace. Harga tetap Rp 2.125.000 ketika pemilik memperjelas isi balasannya.",
  },
  {
    tab: "Aktivitas",
    title: "Pembayaran menutup deal.",
    body: "Setelah balasan disetujui dan pembayaran mock dikonfirmasi, riwayat menampilkan pembayaran dan status WON. Seluruh contoh ini berjalan sebagai simulasi.",
  },
] as const;

const previews = [
  <RecordCard key="lead" variant="white" initials="BP" title="Budi Pratama" subtitle="JATA Studio" statusLabel="Lead baru" footerDate="Pesan masuk · Data contoh" meta={[
    { label: "Kanal", value: "WhatsApp" },
    { label: "Produk", value: "Growth Plan" },
    { label: "Harga katalog", value: "Rp 2.500.000" },
  ]}>
    <p className="mt-4 rounded-[16px] bg-[#F1F5F9] px-4 py-3 text-sm text-[#3F3F46]">“Bisa kurang 20% untuk satu tim?”</p>
  </RecordCard>,
  <div key="pipeline" className="rounded-[22px] bg-white p-4 sm:p-5">
    <h3 className="text-base font-semibold">Pipeline penjualan</h3>
    <p className="mt-1 text-xs text-[#3F3F46]">JATA Studio · 1 lead dalam skenario</p>
    <PipelineFunnelBar className="mt-4 [&>div>div]:basis-auto! [&>div>div]:min-w-0! [&>div>div]:px-2 sm:[&>div>div]:px-4" activeKey="negotiating" items={[
      { key: "new", label: "Baru", count: 0, pct: 0, tone: "dark" },
      { key: "negotiating", label: "Negosiasi", count: 1, pct: 100, tone: "yellow" },
      { key: "closing", label: "Penutupan", count: 0, pct: 0, tone: "outline" },
    ]} />
  </div>,
  <StatusGaugeCard key="guardrail" title="Batas diskon katalog" valuePct={15} subtitle="Growth Plan" accentColor="#2563EB" trackColor="#E2E8F0"
    className="bg-white [&_svg]:mx-auto [&_svg]:max-h-[104px]"
    footer={(
      <div className="flex flex-wrap gap-2 tabular-nums">
        <span className="rounded-full bg-[#FEE2E2] px-2.5 py-1 font-semibold text-[#991B1B]">20% ditolak</span>
        <span className="rounded-full bg-[#D1FAE5] px-2.5 py-1 font-semibold text-[#065F46]">15% lolos · Rp 2.125.000</span>
      </div>
    )}
  />,
  <div key="outbox" className="rounded-[22px] bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-semibold">Approval Outbox</h3>
      <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">Menunggu tinjauan</span>
    </div>
    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      <div className="rounded-[16px] bg-[#F1F5F9] p-3">
        <dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold"><Inbox size={14} aria-hidden="true" /> Draf AI · aiBody</dt>
        <dd>“Growth Plan tersedia di Rp 2.125.000.”</dd>
      </div>
      <div className="rounded-[16px] bg-[#DBEAFE] p-3">
        <dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold"><LockKeyhole size={14} aria-hidden="true" /> Edit pemilik · body</dt>
        <dd>“Pak Budi, kami bisa tawarkan Rp 2.125.000 untuk tim Bapak.”</dd>
      </div>
    </dl>
  </div>,
  <DarkActivityPanel key="activity" title="Aktivitas JATA Studio" counter="2 aktivitas" items={[
    { id: "payment", title: "Pembayaran mock dikonfirmasi", timestamp: "Rp 2.125.000", rightLabel: "WON", rightTone: "lime", icon: <ReceiptText size={15} aria-hidden="true" /> },
    { id: "approval", title: "Balasan disetujui", timestamp: "Approval Outbox", rightLabel: "Disetujui", rightTone: "neutral", icon: <CircleCheck size={15} aria-hidden="true" /> },
  ]} />,
];

export function DealStateStrip() {
  const list = useRef<HTMLOListElement>(null);
  const viewport = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const rows = Array.from(list.current?.children ?? []);
    const panel = viewport.current;
    if (!rows.length || !panel) return;
    let panelHeight = panel.offsetHeight;

    const desktop = window.matchMedia("(min-width: 64rem)");
    const roomy = window.matchMedia("(min-height: 40rem)");
    let frame = 0;
    function update() {
      frame = 0;
      const height = window.innerHeight;
      const readingLine = desktop.matches || !roomy.matches
        ? height * 0.5
        : Math.min(height * 0.86, Math.max(height * 0.54, panelHeight + 78));
      const reached = rows.findLastIndex(row => row.getBoundingClientRect().top <= readingLine);
      setActive(Math.max(0, reached));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    update();
    const observer = new ResizeObserver(() => {
      panelHeight = panel.offsetHeight;
      schedule();
    });
    observer.observe(panel);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div data-ui="deal-state-flow" className="mt-9 grid items-start gap-6 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.78fr)] lg:gap-14">
      <aside ref={viewport} aria-label="Demo produk Aurpact" data-scene={active} className="landing-demo-frame z-10 min-w-0 rounded-[28px] bg-[#18181B] p-2 text-[#09090B] shadow-[0_12px_36px_#09090B24] sm:p-3">
        <div className="flex items-center justify-between gap-3 px-2 py-2 text-xs font-semibold text-[#DBEAFE] sm:px-3">
          <span className="flex items-center gap-2"><MessageSquare size={15} aria-hidden="true" /> Workspace Aurpact</span>
          <span className="tabular-nums">{active + 1} / {scenes.length}</span>
        </div>
        <ol aria-label="Tahap demo" className="mb-2 grid grid-cols-5 gap-1 px-1 text-center text-[10px] font-medium sm:text-xs">
          {scenes.map((scene, i) => (
            <li key={scene.tab} aria-current={i === active ? "step" : undefined}
              className={i === active ? "rounded-full bg-[#2563EB] px-0.5 py-1.5 text-white" : "rounded-full bg-[#09090B] px-0.5 py-1.5 text-[#CBD5E1]"}>
              {scene.tab}
            </li>
          ))}
        </ol>
        <div className="grid min-w-0 rounded-[22px] bg-[#E2E8F0] p-1">
          {previews.map((preview, i) => (
            <div key={preview.key} data-active={i === active} aria-hidden={i !== active}
              className="landing-demo-panel col-start-1 row-start-1 min-w-0 self-center">
              {preview}
            </div>
          ))}
        </div>
      </aside>
      <ol ref={list} className="divide-y divide-[#E2E8F0]">
        {scenes.map(scene => (
          <li key={scene.tab} className="flex min-h-[clamp(10rem,29svh,19rem)] flex-col justify-center py-6 lg:py-10">
            <p className="mb-3 text-xs font-semibold text-[#1D4ED8]">{scene.tab}</p>
            <h3 className="type-sub max-w-[24ch] text-[#09090B]">{scene.title}</h3>
            <p className="type-body mt-3 max-w-[44ch] text-[#3F3F46]">{scene.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
