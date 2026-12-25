"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */

const ICONS = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" />
    </>
  ),
  inbox: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
    </>
  ),
  pipeline: <path d="M3 4h18l-7 8v6l-4 2v-8L3 4Z" />,
  catalog: (
    <>
      <path d="m21 8-9-5-9 5 9 5 9-5Z" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </>
  ),
  channels: (
    <>
      <path d="M4 8h13l-3-3" />
      <path d="M20 16H7l3 3" />
    </>
  ),
  settings: (
    <>
      <path d="M4 6h9" />
      <path d="M17 6h3" />
      <circle cx="15" cy="6" r="2" />
      <path d="M4 12h2" />
      <path d="M10 12h10" />
      <circle cx="8" cy="12" r="2" />
      <path d="M4 18h9" />
      <path d="M17 18h3" />
      <circle cx="15" cy="18" r="2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  zap: <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.5" height="14" rx="1" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
    </>
  ),
  play: <path d="m8 5 11 7-11 7V5Z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pencil: (
    <>
      <path d="M4 20h4l11-11a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m14.5 6.5 3 3" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  phone: (
    <path d="M6.6 3.5h2.6l1.4 4-2 1.5a12 12 0 0 0 6.4 6.4l1.5-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />
  ),
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M9 7V4.5h6V7" />
      <path d="m6.5 7 .8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" />
      <path d="M10 11v5M14 11v5" />
    </>
  ),
  updown: (
    <>
      <path d="m8 9 4-4 4 4" />
      <path d="m8 15 4 4 4-4" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  arrowDown: (
    <>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </>
  ),
  arrowUpRight: (
    <>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  message: (
    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8Z" />
  ),
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  send: (
    <>
      <path d="M21 3 10.5 13.5" />
      <path d="m21 3-6.5 18-4-7.5L3 9.5 21 3Z" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.9-3" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.9 3" />
      <path d="M20 20v-4h-4" />
    </>
  ),
} as const;

type IconName = keyof typeof ICONS;

function Icon({
  name,
  size = 16,
  strokeWidth = 1.7,
  className,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {ICONS[name]}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */

const WORKSPACES = ["Aurenco Core", "Aurenco Studio", "Aurenco Labs"] as const;

type Channel = "WhatsApp" | "Email" | "Instagram";

const CHANNEL_ICON: Record<Channel, IconName> = {
  WhatsApp: "message",
  Email: "mail",
  Instagram: "instagram",
};

const CHANNEL_COLOR: Record<Channel, string> = {
  WhatsApp: "text-[#16A34A]",
  Email: "text-[#2563EB]",
  Instagram: "text-[#D97706]",
};

const OUTBOX_PILL: Record<Channel, string> = {
  WhatsApp: "bg-[#ECFDF5] text-[#065F46]",
  Email: "bg-[#DBEAFE] text-[#1E40AF]",
  Instagram: "bg-[#FEF3C7] text-[#92400E]",
};

function ChannelIcon({ channel, size = 17 }: { channel: Channel; size?: number }) {
  return (
    <span
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center ${CHANNEL_COLOR[channel]}`}
    >
      <Icon name={CHANNEL_ICON[channel]} size={size} strokeWidth={1.8} />
    </span>
  );
}

interface QueueItem {
  id: string;
  name: string;
  business: string;
  channel: Channel;
  offer: string;
  floor: string;
  draft: string;
}

const INITIAL_QUEUE: QueueItem[] = [
  {
    id: "budi",
    name: "Budi Pratama",
    business: "JATA Studio",
    channel: "WhatsApp",
    offer: "Special Package Rp 12.5M (15%)",
    floor: "MinPrice: Rp 12.0M",
    draft:
      "Halo Budi, Special Package Rp 12.5M (diskon 15%) untuk JATA Studio sudah lolos guardrail harga. Siap saya kirim link pembayarannya?",
  },
  {
    id: "sari",
    name: "Sari Wijaya",
    business: "Queen Care Salon",
    channel: "WhatsApp",
    offer: "Growth Plan Rp 8.4M (15%)",
    floor: "MinPrice: Rp 8.0M",
    draft:
      "Halo Sari, Growth Plan Rp 8.4M (diskon 15%) untuk Queen Care Salon sudah termasuk onboarding tim. Lanjut ke pembayaran?",
  },
  {
    id: "andi",
    name: "Andi Prakoso",
    business: "CV Maju Bersama",
    channel: "WhatsApp",
    offer: "Agency Suite Rp 4.2M (10%)",
    floor: "MinPrice: Rp 4.0M",
    draft:
      "Halo Andi, Agency Suite Rp 4.2M (diskon 10%) untuk CV Maju Bersama siap kami buka minggu ini. Mau saya kirim invoice?",
  },
  {
    id: "dewi",
    name: "Dewi Lestari",
    business: "Just Yoga Studio",
    channel: "Email",
    offer: "Starter Kit Rp 1.9M (5%)",
    floor: "MinPrice: Rp 1.8M",
    draft:
      "Halo Dewi, Starter Kit Rp 1.9M (diskon 5%) untuk Just Yoga Studio sudah final. Silakan cek lampiran dan link pembayarannya.",
  },
  {
    id: "rizky",
    name: "Rizky Hidayat",
    business: "Kopi Nusantara",
    channel: "WhatsApp",
    offer: "Growth Plan Rp 7.65M (15%)",
    floor: "MinPrice: Rp 7.5M",
    draft:
      "Halo Rizky, Growth Plan Rp 7.65M (diskon 15%) untuk Kopi Nusantara masih di atas harga lantai. Lanjut?",
  },
  {
    id: "maya",
    name: "Maya Puspita",
    business: "Bumi Hijau Farm",
    channel: "WhatsApp",
    offer: "Special Package Rp 11.9M (15%)",
    floor: "MinPrice: Rp 11.0M",
    draft:
      "Halo Maya, Special Package Rp 11.9M (diskon 15%) untuk Bumi Hijau Farm siap dikirim hari ini. Konfirmasi ya.",
  },
  {
    id: "fajar",
    name: "Fajar Nugroho",
    business: "Bengkel Jaya Motor",
    channel: "WhatsApp",
    offer: "Starter Kit Rp 1.85M (5%)",
    floor: "MinPrice: Rp 1.8M",
    draft:
      "Halo Fajar, Starter Kit Rp 1.85M (diskon 5%) untuk Bengkel Jaya Motor cocok dengan anggaran tim. Siap lanjut?",
  },
  {
    id: "nabila",
    name: "Nabila Putri",
    business: "Almond Skin Lab",
    channel: "Email",
    offer: "Growth Plan Rp 8.1M (10%)",
    floor: "MinPrice: Rp 7.8M",
    draft:
      "Halo Nabila, Growth Plan Rp 8.1M (diskon 10%) untuk Almond Skin Lab sudah lolos cek harga. Saya siapkan link bayarnya?",
  },
  {
    id: "hendra",
    name: "Hendra Gunawan",
    business: "Samudra Logistik",
    channel: "WhatsApp",
    offer: "Agency Suite Rp 4.0M (12%)",
    floor: "MinPrice: Rp 3.8M",
    draft:
      "Halo Hendra, Agency Suite Rp 4.0M (diskon 12%) untuk Samudra Logistik siap kami kunci. Lanjut ke invoice?",
  },
  {
    id: "putri",
    name: "Putri Maharani",
    business: "Sekar Florist",
    channel: "WhatsApp",
    offer: "Starter Kit Rp 1.8M (0%)",
    floor: "MinPrice: Rp 1.8M",
    draft:
      "Halo Putri, Starter Kit Rp 1.8M untuk Sekar Florist sesuai harga katalog. Mau saya kirim link pembayarannya?",
  },
  {
    id: "agus",
    name: "Agus Setiawan",
    business: "Tunas Bangunan",
    channel: "WhatsApp",
    offer: "Growth Plan Rp 7.9M (12%)",
    floor: "MinPrice: Rp 7.5M",
    draft:
      "Halo Agus, Growth Plan Rp 7.9M (diskon 12%) untuk Tunas Bangunan sudah lolos guardrail. Siap diproses?",
  },
  {
    id: "lina",
    name: "Lina Marlina",
    business: "Rasa Dapur Katering",
    channel: "Instagram",
    offer: "Starter Kit Rp 1.95M (5%)",
    floor: "MinPrice: Rp 1.8M",
    draft:
      "Halo Lina, Starter Kit Rp 1.95M (diskon 5%) untuk Rasa Dapur Katering siap kirim. Konfirmasi alamat email ya.",
  },
  {
    id: "bayu",
    name: "Bayu Pratama",
    business: "Cakra Digital",
    channel: "Email",
    offer: "Agency Suite Rp 4.1M (8%)",
    floor: "MinPrice: Rp 4.0M",
    draft:
      "Halo Bayu, Agency Suite Rp 4.1M (diskon 8%) untuk Cakra Digital sudah sesuai batas diskon. Lanjut?",
  },
  {
    id: "intan",
    name: "Intan Permata",
    business: "Pesona Travel",
    channel: "WhatsApp",
    offer: "Special Package Rp 12.2M (12%)",
    floor: "MinPrice: Rp 12.0M",
    draft:
      "Halo Intan, Special Package Rp 12.2M (diskon 12%) untuk Pesona Travel masih di atas harga lantai. Mau saya kirim link bayar?",
  },
];

const BATCH_DRAFTS: Omit<QueueItem, "id">[] = [
  {
    name: "Tono Susilo",
    business: "Sinar Abadi Logistik",
    channel: "WhatsApp",
    offer: "Growth Plan Rp 7.65M (15%)",
    floor: "MinPrice: Rp 7.5M",
    draft:
      "Halo Tono, Growth Plan Rp 7.65M (diskon 15%) untuk Sinar Abadi Logistik sudah lolos guardrail. Lanjut ke pembayaran?",
  },
  {
    name: "Ratna Sari",
    business: "Griya Sehat",
    channel: "WhatsApp",
    offer: "Starter Kit Rp 1.85M (5%)",
    floor: "MinPrice: Rp 1.8M",
    draft:
      "Halo Ratna, Starter Kit Rp 1.85M (diskon 5%) untuk Griya Sehat siap dikirim hari ini. Konfirmasi ya.",
  },
  {
    name: "Dimas Saputra",
    business: "Loka Karya",
    channel: "Email",
    offer: "Agency Suite Rp 4.0M (10%)",
    floor: "MinPrice: Rp 3.8M",
    draft:
      "Halo Dimas, Agency Suite Rp 4.0M (diskon 10%) untuk Loka Karya sudah sesuai batas diskon. Mau saya kirim invoice?",
  },
  {
    name: "Fitri Handayani",
    business: "Bumi Kriya",
    channel: "Instagram",
    offer: "Growth Plan Rp 7.9M (12%)",
    floor: "MinPrice: Rp 7.5M",
    draft:
      "Halo Fitri, Growth Plan Rp 7.9M (diskon 12%) untuk Bumi Kriya sudah lolos cek harga. Siap lanjut?",
  },
  {
    name: "Yusuf Maulana",
    business: "Laut Biru",
    channel: "WhatsApp",
    offer: "Special Package Rp 12.2M (12%)",
    floor: "MinPrice: Rp 12.0M",
    draft:
      "Halo Yusuf, Special Package Rp 12.2M (diskon 12%) untuk Laut Biru masih di atas harga lantai. Lanjut ke pembayaran?",
  },
];

type Tone = "info" | "indigo" | "amber" | "won" | "lost" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  info: "bg-[#DBEAFE] text-[#1E40AF]",
  indigo: "bg-[#E0E7FF] text-[#3730A3]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  won: "bg-[#D1FAE5] text-[#065F46]",
  lost: "bg-[#FEE2E2] text-[#991B1B]",
  neutral: "bg-[#F4F4F5] text-[#3F3F46]",
};

interface ActivityItem {
  id: string;
  name: string;
  channel: Channel;
  meta: string;
  status: string;
  tone: Tone;
}

const INITIAL_ACTIVITIES: ActivityItem[] = [
  {
    id: "act-jata-planes",
    name: "JATA Planes Studio · Pondok Indah",
    channel: "WhatsApp",
    meta: "WhatsApp · 2 mnt lalu",
    status: "Negotiating",
    tone: "info",
  },
  {
    id: "act-queen-care",
    name: "Queen Care Salon & Spa",
    channel: "WhatsApp",
    meta: "WhatsApp · 14 mnt lalu",
    status: "Proposal Sent",
    tone: "indigo",
  },
  {
    id: "act-just-yoga",
    name: "Just Yoga Wijaya 1",
    channel: "Email",
    meta: "Email · 31 mnt lalu",
    status: "Payment Pending",
    tone: "amber",
  },
  {
    id: "act-cv-maju",
    name: "CV Maju Bersama",
    channel: "WhatsApp",
    meta: "WhatsApp · 1 jam lalu",
    status: "Negotiating",
    tone: "info",
  },
];

const PRODUCT_ROWS = [
  { name: "Auren Core SaaS", sent: 319, response: 95, close: 82 },
  { name: "Agency Suite", sent: 282, response: 92, close: 39 },
  { name: "Custom API integration", sent: 55, response: 73, close: 38 },
];

/* ------------------------------------------------------------------ */
/*  Chart data                                                         */
/* ------------------------------------------------------------------ */

type RangeKey = "7d" | "14d" | "30d";

const STAGE_NAMES = ["Intro", "Qualify", "Negotiate", "Offer", "Closing"] as const;
const STAGE_SUBS = ["Outbound Chats", "54% conv", "54% conv", "81% conv", "Hit Rate"] as const;

interface ChartStage {
  total: number;
  base: number;
  line: number;
  note: string;
}

const CHART: Record<RangeKey, { label: string; stages: ChartStage[] }> = {
  "7d": {
    label: "Last 7 Days",
    stages: [
      { total: 400, base: 240, line: 236, note: "342 percakapan keluar · 54% lanjut ke Qualify" },
      { total: 290, base: 135, line: 184, note: "186 prospek qualified · 54% lanjut ke Negotiate" },
      { total: 170, base: 82, line: 118, note: "48 negosiasi aktif · 81% lanjut ke Offer" },
      { total: 96, base: 46, line: 62, note: "32 penawaran lolos guardrail · 34% lanjut ke Closing" },
      { total: 42, base: 22, line: 28, note: "11 deal won · Rp 184.5M nilai kesepakatan" },
    ],
  },
  "14d": {
    label: "Last 14 Days",
    stages: [
      { total: 366, base: 214, line: 212, note: "478 percakapan keluar · 52% lanjut ke Qualify" },
      { total: 304, base: 148, line: 190, note: "248 prospek qualified · 56% lanjut ke Negotiate" },
      { total: 210, base: 104, line: 140, note: "64 negosiasi aktif · 78% lanjut ke Offer" },
      { total: 128, base: 62, line: 84, note: "41 penawaran lolos guardrail · 37% lanjut ke Closing" },
      { total: 64, base: 32, line: 42, note: "15 deal won · Rp 248.0M nilai kesepakatan" },
    ],
  },
  "30d": {
    label: "Last 30 Days",
    stages: [
      { total: 390, base: 228, line: 228, note: "912 percakapan keluar · 53% lanjut ke Qualify" },
      { total: 338, base: 164, line: 208, note: "486 prospek qualified · 55% lanjut ke Negotiate" },
      { total: 246, base: 122, line: 164, note: "126 negosiasi aktif · 80% lanjut ke Offer" },
      { total: 158, base: 78, line: 102, note: "79 penawaran lolos guardrail · 39% lanjut ke Closing" },
      { total: 92, base: 46, line: 58, note: "31 deal won · Rp 512.5M nilai kesepakatan" },
    ],
  },
};

function chartPaths(stages: ChartStage[]) {
  const pts = stages.map((s, i) => ({
    x: 10 + i * 20,
    y: 100 - Math.min(100, (s.line / 400) * 100),
  }));
  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a.x + b.x) / 2;
    linePath += ` C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`;
  }
  const area = `${linePath} L ${pts[pts.length - 1].x} 100 L ${pts[0].x} 100 Z`;
  return { linePath, area };
}

/* ------------------------------------------------------------------ */
/*  Small panels                                                       */
/* ------------------------------------------------------------------ */

function PipelinePanel({
  range,
  onRange,
  selected,
  onSelect,
}: {
  range: RangeKey;
  onRange: (r: RangeKey) => void;
  selected: number;
  onSelect: (i: number) => void;
}) {
  const cfg = CHART[range];
  const { linePath, area } = useMemo(() => chartPaths(cfg.stages), [cfg]);
  const active = cfg.stages[selected];

  return (
    <div id="dashboard-pipeline" data-ui="pipeline-chart" className="ui-card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] font-semibold text-[#09090B]">
          Negotiation Pipeline &amp; Activity Graph
        </p>
        <select
          value={range}
          onChange={(e) => onRange(e.target.value as RangeKey)}
          aria-label="Rentang grafik pipeline"
          className="ui-select h-8 px-2.5 text-[13px] font-medium"
        >
          {(Object.keys(CHART) as RangeKey[]).map((k) => (
            <option key={k} value={k}>
              {CHART[k].label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 pl-8 pr-0 sm:pr-9">
        <div className="relative h-[188px] sm:h-[204px] xl:h-[196px]">
          {[0, 25, 50, 75, 100].map((p) => (
            <div
              key={p}
              className="pointer-events-none absolute inset-x-0"
              style={{ top: `${p}%` }}
            >
              <div className="h-px w-full bg-[#EEF2F6]" /* taste-skill-ignore */ />
              <span className="tabular absolute -left-8 w-6 -translate-y-1/2 text-right text-[12px] text-[#71717A]">
                {400 - (p / 100) * 400}
              </span>
              <span className="tabular absolute -right-9 hidden w-7 -translate-y-1/2 text-left text-[12px] text-[#71717A] sm:inline-block">
                {8 - (p / 100) * 8}K
              </span>
            </div>
          ))}

          <div className="relative z-10 grid h-full grid-cols-5 gap-1">
            {cfg.stages.map((s, i) => {
              const isActive = i === selected;
              const totalPct = (s.total / 400) * 100;
              const baseShare = (s.base / s.total) * 100;
              return (
                <button
                  key={STAGE_NAMES[i]}
                  type="button"
                  onClick={() => onSelect(i)}
                  aria-pressed={isActive}
                  aria-label={`${STAGE_NAMES[i]}: ${s.total} deals`}
                  className="group flex h-full items-end justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                >
                  <span
                    className="flex w-[62%] max-w-[58px] min-w-[20px] flex-col justify-end overflow-hidden rounded-t-lg"
                    style={{ height: `${totalPct}%` }}
                  >
                    <span
                      className="ui-bar w-full"
                      style={{
                        height: `${100 - baseShare}%`,
                        backgroundColor: isActive ? "#1D4ED8" : "#60A5FA",
                        opacity: isActive ? 1 : 0.9,
                      }}
                    />
                    <span
                      className="w-full"
                      style={{
                        height: `${baseShare}%`,
                        backgroundColor: isActive ? "#93C5FD" : "#DBEAFE",
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
          >
            <path d={area} fill="#3B82F6" opacity="0.1" />
            <path
              d={linePath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="mt-2.5 grid grid-cols-5 gap-1 text-center">
          {STAGE_NAMES.map((name, i) => {
            const isActive = i === selected;
            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelect(i)}
                aria-pressed={isActive}
                className="block w-full rounded-lg px-0.5 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                <span
                  className={`block text-[12px] leading-tight font-semibold sm:text-[13px] ${
                    isActive ? "text-[#09090B]" : "text-[#3F3F46]"
                  }`}
                >
                  {i === 2 ? (
                    <>
                      <span className="sm:hidden">Nego</span>
                      <span className="hidden sm:inline">{name}</span>
                    </>
                  ) : (
                    name
                  )}
                </span>
                <span className="mt-0.5 block text-[12px] leading-tight text-[#52525B]">
                  {i === 0 ? (
                    <>
                      <span className="sm:hidden">Outbound</span>
                      <span className="hidden sm:inline">Outbound Chats</span>
                    </>
                  ) : (
                    STAGE_SUBS[i]
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex items-start gap-2 border-t border-[#EEF2F6] pt-3" /* taste-skill-ignore */>
        <span aria-hidden="true" className="mt-[6px] h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
        <p className="text-[13px] leading-snug text-[#3F3F46]">
          <span className="font-semibold text-[#09090B]">{STAGE_NAMES[selected]}:</span>{" "}
          {active.note}
        </p>
      </div>
    </div>
  );
}

function OutboxPanel({
  queue,
  draftText,
  editing,
  notice,
  textareaRef,
  onDraftChange,
  onToggleEdit,
  onApprove,
  onReject,
  onReset,
}: {
  queue: QueueItem[];
  draftText: string;
  editing: boolean;
  notice: string | null;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onDraftChange: (v: string) => void;
  onToggleEdit: () => void;
  onApprove: () => void;
  onReject: () => void;
  onReset: () => void;
}) {
  const current = queue[0];
  const footerText = notice
    ? notice
    : queue.length > 1
      ? `1 of ${queue.length} drafts · berikutnya: ${queue[1].name} · ${queue[1].business}`
      : queue.length === 1
        ? "1 of 1 draft · antrean terakhir"
        : "Semua draf sudah ditinjau.";

  return (
    <div id="dashboard-outbox" data-ui="approval-outbox" className="ui-card p-4 md:p-5">
      <p className="text-[15px] font-semibold text-[#09090B]">Approval Outbox (HITL Review)</p>

      {current ? (
        <>
          <div className="ui-sub mt-3 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-1">
                <span className="mt-0.5 shrink-0">
                  <ChannelIcon channel={current.channel} size={16} />
                </span>
                <p
                  className="min-w-0 text-[14px] leading-snug font-semibold text-[#09090B]"
                  title={`${current.name} · ${current.business}`}
                >
                  {current.name} · {current.business}
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium ${OUTBOX_PILL[current.channel]}`}
              >
                {current.channel}
              </span>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-[13px]" /* taste-skill-ignore */>
              <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-[104px_minmax(0,1fr)]">
                <span className="font-semibold text-[#18181B]">AI Draft Offer:</span>
                <span className="text-[#18181B] sm:text-right">{current.offer}</span>
              </div>
              <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-[104px_minmax(0,1fr)]">
                <span className="font-semibold text-[#18181B]">Guardrail Check:</span>
                <span className="text-[#18181B] sm:text-right">
                  <span className="font-semibold text-[#047857]">PASSED</span>{" "}
                  <span className="text-[#52525B]">({current.floor})</span>
                </span>
              </div>
              <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-[104px_minmax(0,1fr)]">
                <span className="font-semibold text-[#18181B]">Diff view:</span>
                <span className="text-[#3F3F46] sm:text-right">AI proposed → Owner editable</span>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              rows={2}
              value={draftText}
              readOnly={!editing}
              onChange={(e) => onDraftChange(e.target.value)}
              aria-label="Draf balasan AI yang bisa disunting owner"
              className={`ui-field mt-2.5 block min-h-16 w-full resize-none overflow-hidden px-3 py-2 text-[13px] leading-snug text-[#09090B] transition-colors ${
                editing ? "border-[#2563EB] bg-white" : "bg-[#F8FAFC]"
              }`}
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onApprove}
                className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[13px] font-medium text-white hover:bg-[#1D4ED8]"
              >
                <Icon name="check" size={14} strokeWidth={2.2} />
                Approve &amp; Send
              </button>
              <button
                type="button"
                onClick={onToggleEdit}
                className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                <Icon name={editing ? "check" : "pencil"} size={14} />
                {editing ? "Simpan Draf" : "Edit Draft"}
              </button>
              <button
                type="button"
                onClick={onReject}
                className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <Icon name="x" size={14} strokeWidth={2.2} />
                Reject
              </button>
            </div>
          </div>

          <p className="mt-3 text-[13px] leading-snug text-[#52525B]">
            {footerText}
          </p>
        </>
      ) : (
        <>
          <div className="mt-3 flex min-h-[252px] flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
            <span className="mb-1 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#D1FAE5] text-[#047857]">
              <Icon name="check" size={20} strokeWidth={2.2} />
            </span>
            <p className="text-[14px] font-semibold text-[#09090B]">Antrean Outbox bersih</p>
            <p className="max-w-[30ch] text-[13px] leading-snug text-[#52525B]">
              Semua draf sudah ditinjau owner. Jalankan batch untuk menarik penawaran baru.
            </p>
            <button
              type="button"
              onClick={onReset}
              className="btn-press mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <Icon name="refresh" size={14} />
              Muat ulang antrean
            </button>
          </div>
          <p className="mt-3 text-[13px] leading-snug text-[#52525B]">
            {footerText}
          </p>
        </>
      )}
    </div>
  );
}

function ConversionPanel({ query }: { query: string }) {
  const q = query.trim().toLowerCase();
  const rows = q
    ? PRODUCT_ROWS.filter((r) => r.name.toLowerCase().includes(q))
    : PRODUCT_ROWS;
  const totals = rows.reduce(
    (a, r) => ({
      sent: a.sent + r.sent,
      resp: a.resp + r.response * r.sent,
      close: a.close + r.close * r.sent,
    }),
    { sent: 0, resp: 0, close: 0 }
  );
  const respRate = totals.sent ? Math.round(totals.resp / totals.sent) : 0;
  const closeRate = totals.sent ? Math.round(totals.close / totals.sent) : 0;

  return (
    <div id="dashboard-catalog" data-ui="conversion-table" className="ui-card p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-[15px] font-semibold text-[#09090B]">
          What Works (Conversion by Product &amp; Hook)
        </p>
        {q && (
          <span className="text-[13px] text-[#52525B]">
            {rows.length} dari {PRODUCT_ROWS.length} produk
          </span>
        )}
      </div>

      <table className="ui-table mt-3">
        <thead>
          <tr>
            <th scope="col">Product</th>
            <th scope="col" className="num">
              Sent
            </th>
            <th scope="col" className="num">
              <span className="sm:hidden">Response</span>
              <span className="hidden sm:inline">Response Rate</span>
            </th>
            <th scope="col" className="num">
              <span className="sm:hidden">Close</span>
              <span className="hidden sm:inline">Close Rate</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="transition-colors hover:bg-[#F8FAFC]">
              <td className="text-[14px] font-medium">{r.name}</td>
              <td className="num text-[14px]">{r.sent}</td>
              <td className="num text-[14px]">{r.response}%</td>
              <td className="num text-[14px]">{r.close}%</td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-8 text-center text-[13px] text-[#52525B]">
                Tidak ada produk yang cocok dengan “{query.trim()}”.
              </td>
            </tr>
          ) : (
            <tr className="font-semibold">
              <td className="text-[14px]">{q ? "Subtotal" : "Total"}</td>
              <td className="num text-[14px]">{totals.sent}</td>
              <td className="num text-[14px]">{respRate}%</td>
              <td className="num text-[14px]">{closeRate}%</td>
            </tr>
          )}
        </tbody>
      </table>

      <p className="mt-3 text-[13px] text-[#52525B]">
        Response rate dihitung dari balasan unik dalam 24 jam pertama.
      </p>
    </div>
  );
}

function ActivityPanel({
  activities,
  query,
  calledId,
  canRestore,
  onCall,
  onRemove,
  onRename,
  onRestore,
}: {
  activities: ActivityItem[];
  query: string;
  calledId: string | null;
  canRestore: boolean;
  onCall: (id: string) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onRestore: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const q = query.trim().toLowerCase();
  const rows = q
    ? activities.filter((a) =>
        `${a.name} ${a.meta} ${a.status} ${a.channel}`.toLowerCase().includes(q)
      )
    : activities;

  function startEdit(a: ActivityItem) {
    setEditingId(a.id);
    setNameDraft(a.name);
  }

  function commitEdit() {
    if (editingId) {
      const next = nameDraft.trim();
      if (next) onRename(editingId, next);
    }
    setEditingId(null);
  }

  return (
    <div id="dashboard-channels" data-ui="live-activity" className="ui-card p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-[15px] font-semibold text-[#09090B]">
          Live Activity &amp; Channel Status
        </p>
        <span className="tabular text-[13px] text-[#52525B]">
          {q ? `${rows.length} cocok` : `${rows.length} aktif`}
        </span>
      </div>

      {rows.length > 0 ? (
        <ul className="mt-2 divide-y divide-[#F1F5F9]" /* taste-skill-ignore */>
          {rows.map((a) => {
            const editing = editingId === a.id;
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 py-2.5">
                <ChannelIcon channel={a.channel} />
                <div className="min-w-0 flex-1 basis-[140px]">
                  {editing ? (
                    <input
                      autoFocus
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitEdit();
                        }
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      aria-label="Ubah nama prospek"
                      className="ui-field h-7 w-full px-2 text-[13px] text-[#09090B]"
                    />
                  ) : (
                    <p
                      className="truncate text-[14px] font-medium text-[#09090B]"
                      title={a.name}
                    >
                      {a.name}
                    </p>
                  )}
                  <p className="truncate text-[13px] text-[#52525B]">
                    {calledId === a.id ? "Sedang dihubungi…" : a.meta}
                  </p>
                </div>

                <div className="ml-auto flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium ${TONE_CLASS[a.tone]}`}
                  >
                    {a.status}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onCall(a.id)}
                      aria-label={`Hubungi ${a.name}`}
                      aria-pressed={calledId === a.id}
                      title="Hubungi"
                      className="ui-iconbtn"
                    >
                      <Icon name="phone" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(a)}
                      aria-label={`Ubah nama ${a.name}`}
                      title="Ubah nama"
                      className="ui-iconbtn"
                    >
                      <Icon name="pencil" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(a.id)}
                      aria-label={`Hapus ${a.name} dari aktivitas`}
                      title="Hapus dari aktivitas"
                      className="ui-iconbtn ui-iconbtn-danger"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-3 flex min-h-[164px] flex-col items-center justify-center gap-1.5 rounded-xl bg-[#F8FAFC] p-5 text-center">
          <p className="text-[14px] font-semibold text-[#09090B]">Tidak ada aktivitas yang cocok</p>
          <p className="max-w-[34ch] text-[13px] leading-snug text-[#52525B]">
            {q
              ? `Tidak ditemukan prospek atau produk untuk “${query.trim()}”.`
              : "Daftar aktivitas sudah kosong."}
          </p>
          {canRestore && (
            <button
              type="button"
              onClick={onRestore}
              className="btn-press mt-1.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <Icon name="refresh" size={13} />
              Muat ulang aktivitas
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Navigation data                                                    */
/* ------------------------------------------------------------------ */

const NAV_ITEMS: {
  id: string;
  label: string;
  short: string;
  icon: IconName;
  target: string;
}[] = [
  { id: "dashboard", label: "Dashboard", short: "Dashboard", icon: "dashboard", target: "tampilan-dashboard" },
  { id: "outbox", label: "Approval Outbox", short: "Outbox", icon: "inbox", target: "dashboard-outbox" },
  { id: "pipeline", label: "Pipeline Board", short: "Pipeline", icon: "pipeline", target: "dashboard-pipeline" },
  { id: "catalog", label: "Catalog & Guardrails", short: "Katalog", icon: "catalog", target: "dashboard-catalog" },
  { id: "channels", label: "Channel Adapters", short: "Channel", icon: "channels", target: "dashboard-channels" },
  { id: "settings", label: "Settings", short: "Setelan", icon: "settings", target: "mulai" },
];

/* ------------------------------------------------------------------ */
/*  Dashboard                                                          */
/* ------------------------------------------------------------------ */

export function DashboardPreview() {
  const [workspaceIndex, setWorkspaceIndex] = useState(0);
  const [activeNav, setActiveNav] = useState("dashboard");
  const [running, setRunning] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>(INITIAL_QUEUE);
  const [draftText, setDraftText] = useState(INITIAL_QUEUE[0].draft);
  const [editing, setEditing] = useState(false);
  const [offersGenerated, setOffersGenerated] = useState(32);
  const [batchCount, setBatchCount] = useState(0);
  const [batchNote, setBatchNote] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("7d");
  const [selectedStage, setSelectedStage] = useState(0);
  const [query, setQuery] = useState("");
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);
  const [calledId, setCalledId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const resize = () => {
      ta.style.height = "auto";
      ta.style.height = `${Math.max(ta.scrollHeight, 64)}px`;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [draftText, queue, editing]);

  const workspace = WORKSPACES[workspaceIndex];
  const pending = queue.length;

  function cycleWorkspace() {
    setWorkspaceIndex((i) => (i + 1) % WORKSPACES.length);
  }

  function handleNav(item: (typeof NAV_ITEMS)[number]) {
    setActiveNav(item.id);
    document.getElementById(item.target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleRunning() {
    const next = !running;
    setRunning(next);
    setBatchNote(
      next
        ? "Autopilot dilanjutkan · pengiriman mengikuti antrean Outbox."
        : "Autopilot dijeda · tidak ada pesan keluar sampai dilanjutkan."
    );
  }

  function runBatch() {
    const template = BATCH_DRAFTS[batchCount % BATCH_DRAFTS.length];
    const id = `batch-${batchCount}-${template.name.toLowerCase().replace(/\s+/g, "-")}`;
    const item: QueueItem = { ...template, id };
    const wasEmpty = queue.length === 0;
    setQueue([...queue, item]);
    setOffersGenerated((n) => n + 1);
    setBatchCount((n) => n + 1);
    setBatchNote(`Batch dijalankan · 1 draf baru (${item.name}) masuk antrean Outbox.`);
    if (wasEmpty) {
      setDraftText(item.draft);
      setEditing(false);
      setNotice(`Draf baru untuk ${item.name} siap ditinjau.`);
    }
  }

  function approveCurrent() {
    const current = queue[0];
    if (!current) return;
    const next = queue.slice(1);
    setQueue(next);
    setDraftText(next[0]?.draft ?? "");
    setEditing(false);
    setActivities((items) => [
      {
        id: `out-${current.id}-${items.length}`,
        name: `${current.name} · ${current.business}`,
        channel: current.channel,
        meta: `Outbox · disetujui & dikirim via ${current.channel}`,
        status: "Approved",
        tone: "won",
      },
      ...items,
    ]);
    setNotice(`${current.name} disetujui & dikirim via ${current.channel}.`);
  }

  function rejectCurrent() {
    const current = queue[0];
    if (!current) return;
    const next = queue.slice(1);
    setQueue(next);
    setDraftText(next[0]?.draft ?? "");
    setEditing(false);
    setActivities((items) => [
      {
        id: `out-${current.id}-${items.length}`,
        name: `${current.name} · ${current.business}`,
        channel: current.channel,
        meta: "Outbox · ditolak owner",
        status: "Rejected",
        tone: "lost",
      },
      ...items,
    ]);
    setNotice(`${current.name} ditolak dan tidak dikirim.`);
  }

  function toggleEdit() {
    if (editing) {
      setEditing(false);
      const current = queue[0];
      setNotice(current ? `Draf untuk ${current.name} disimpan.` : null);
    } else {
      setEditing(true);
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
        textareaRef.current?.setSelectionRange(
          textareaRef.current.value.length,
          textareaRef.current.value.length
        );
      });
    }
  }

  function resetQueue() {
    setQueue(INITIAL_QUEUE);
    setDraftText(INITIAL_QUEUE[0].draft);
    setEditing(false);
    setNotice("Antrean 14 draf dimuat ulang.");
  }

  function callActivity(id: string) {
    setCalledId((cur) => (cur === id ? null : id));
  }

  function removeActivity(id: string) {
    setActivities((items) => items.filter((a) => a.id !== id));
  }

  function renameActivity(id: string, name: string) {
    setActivities((items) => items.map((a) => (a.id === id ? { ...a, name } : a)));
  }

  function restoreActivities() {
    setActivities(INITIAL_ACTIVITIES);
    setCalledId(null);
  }

  return (
    <div className="rounded-xl bg-[#F1F5F9] p-2 md:p-2.5">
      <div id="tampilan-dashboard" className="overflow-hidden rounded-xl bg-white">
        <div className="grid lg:grid-cols-[228px_minmax(0,1fr)]">
          {/* Sidebar / desktop */}
          <aside data-ui="dashboard-sidebar" className="hidden bg-white p-4 lg:flex lg:flex-col lg:justify-between">
            <div>
              <div className="flex items-center gap-2.5 px-1">
                <img
                  src="/brand/icon-acsent-160.jpg"
                  alt="Ikon Aurpact"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-lg object-cover"
                />
                <div className="leading-tight">
                  <p className="text-[17px] font-semibold tracking-[-0.01em] text-[#09090B]">
                    Aurpact
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#52525B]">Pacta by Auren</p>
                </div>
              </div>

              <button
                type="button"
                onClick={cycleWorkspace}
                aria-label="Ganti workspace"
                title="Ganti workspace"
                className="btn-press mt-5 flex w-full items-center gap-2.5 rounded-lg bg-[#F4F4F5] p-2.5 text-left hover:bg-[#E4E4E7]"
              >
                <img
                  src="/brand/icon-acsent-160.jpg"
                  alt=""
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-lg object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] leading-tight text-[#52525B]">
                    Workspace
                  </span>
                  <span className="mt-0.5 block truncate text-[14px] leading-tight font-semibold text-[#09090B]">
                    {workspace}
                  </span>
                </span>
                <Icon name="updown" size={15} className="text-[#52525B]" />
              </button>

              <nav aria-label="Navigasi dashboard" className="mt-5 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item)}
                      aria-current={active ? "page" : undefined}
                      className={`btn-press flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14px] font-medium ${
                        active
                          ? "bg-[#F1F5F9] text-[#09090B]"
                          : "text-[#3F3F46] hover:bg-[#F8FAFC] hover:text-[#09090B]"
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        size={17}
                        className={active ? "text-[#2563EB]" : "text-[#52525B]"}
                      />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.id === "outbox" && pending > 0 && (
                        <span className="tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1.5 text-[13px] leading-none font-semibold text-white">
                          {pending}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="mt-6 flex items-center gap-2.5 px-1">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-[13px] font-semibold text-[#1E40AF]">
                AD
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[14px] font-medium text-[#09090B]">
                  Aurenco Dev Team
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#3F3F46]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      running ? "bg-[#10B981]" : "bg-[#F59E0B]"
                    }`}
                  />
                  Autopilot: {running ? "Active" : "Paused"}
                </p>
              </div>
            </div>
          </aside>

          {/* Main column */}
          <div className="min-w-0 bg-[#FAFAFA]">
            {/* Top bar */}
            <div
              data-ui="dashboard-topbar"
              className="flex flex-wrap items-center gap-2.5 border-b border-[#E2E8F0] bg-white px-3 py-3 md:px-5" /* taste-skill-ignore */
            >
              <p className="min-w-0 flex-1 text-[15px] leading-snug font-semibold tracking-[-0.01em] text-[#09090B] lg:text-[17px]">
                Aurpact <span className="hidden sm:inline">(Pacta by Auren)</span>
                <span className="hidden xl:inline">
                  {" "}
                  · Human-Governed AI Sales &amp; Dealing OS
                </span>
              </p>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <label className="relative min-w-0 flex-1 sm:w-[190px] sm:flex-none xl:w-[224px]">
                  <span className="sr-only">Cari prospek atau produk</span>
                  <Icon
                    name="search"
                    size={15}
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#71717A]"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search"
                    className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pr-2.5 pl-8 text-[13px] text-[#09090B] placeholder:text-[#71717A]"
                  />
                </label>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[13px] font-medium whitespace-nowrap text-[#065F46]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Production
                  <span className="hidden sm:inline"> | Phase 0-1</span>
                </span>
              </div>
            </div>

            {/* Mobile workspace + nav */}
            <div
              data-ui="dashboard-mobile-bar"
              className="border-b border-[#E2E8F0] bg-white px-3 py-2.5 lg:hidden" /* taste-skill-ignore */
            >
              <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="truncate text-[13px] text-[#52525B]">
                  Workspace ·{" "}
                  <span className="text-[14px] font-semibold text-[#09090B]">{workspace}</span>
                </p>
                <button
                  type="button"
                  onClick={cycleWorkspace}
                  className="btn-press inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F4F4F5] px-2 py-1 text-[13px] font-medium text-[#3F3F46] hover:bg-[#E4E4E7]"
                >
                  Ganti
                  <Icon name="updown" size={13} />
                </button>
              </div>
              <nav aria-label="Navigasi dashboard seluler" className="mt-2 flex flex-wrap gap-1.5">
                {NAV_ITEMS.map((item) => {
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item)}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className={`btn-press inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium ${
                        active
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F4F4F5] text-[#3F3F46] hover:bg-[#E4E4E7]"
                      }`}
                    >
                      <Icon name={item.icon} size={14} />
                      {item.short}
                      {item.id === "outbox" && pending > 0 && (
                        <span className="tabular rounded-full bg-white px-1.5 text-[12px] leading-tight font-semibold text-[#B91C1C]">
                          {pending}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Canvas */}
            <div className="space-y-3.5 p-3 md:space-y-4 md:p-4 xl:p-5">
              {/* Autopilot banner */}
              <div
                data-ui="autopilot-banner"
                className="ui-card flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 md:px-4"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <Icon
                    name="zap"
                    size={18}
                    className={`mt-0.5 shrink-0 ${running ? "text-[#2563EB]" : "text-[#D97706]"}`}
                  />
                  <div className="min-w-0">
                    <p className="text-[14px] leading-snug text-[#09090B]">
                      <span className="font-semibold">
                        Autopilot {running ? "Running" : "Paused"}
                      </span>
                      <span className="text-[#3F3F46]">
                        {" "}
                        ·{" "}
                        {running
                          ? "Human-Governed AI Sales OS active across 3 channels"
                          : "Outbound sending ditahan sampai Anda melanjutkan"}
                      </span>
                      <span className="text-[#3F3F46]"> · </span>
                      <span className="font-semibold">{pending} drafts</span>
                      <span className="text-[#3F3F46]"> awaiting approval in Outbox</span>
                    </p>
                    {batchNote && (
                      <p className="mt-1 text-[13px] leading-snug text-[#2563EB]" role="status">
                        {batchNote}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleRunning}
                    aria-pressed={!running}
                    className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                  >
                    <Icon name={running ? "pause" : "play"} size={14} />
                    {running ? "Pause Autopilot" : "Resume Autopilot"}
                  </button>
                  <button
                    type="button"
                    onClick={runBatch}
                    className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[13px] font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Icon name="send" size={14} />
                    Run Batch
                  </button>
                </div>
              </div>

              {/* KPI cards */}
              <div
                data-ui="kpi-strip"
                className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
              >
                <div className="ui-card p-3.5 md:p-4">
                  <p className="text-[13px] text-[#52525B]">Leads Acquired</p>
                  <p className="tabular mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em] text-[#09090B]">
                    342
                  </p>
                  <p className="mt-1.5 text-[13px] font-medium text-[#047857]">+18% today</p>
                </div>
                <div className="ui-card p-3.5 md:p-4">
                  <p className="text-[13px] text-[#52525B]">AI Qualified</p>
                  <p className="tabular mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em] text-[#09090B]">
                    186
                  </p>
                  <p className="mt-1.5 text-[13px] text-[#52525B]">54% conv.</p>
                </div>
                <div className="ui-card p-3.5 md:p-4">
                  <p className="text-[13px] text-[#52525B]">Active Negotiations</p>
                  <p className="tabular mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em] text-[#09090B]">
                    48
                  </p>
                  <p className="mt-1.5 text-[13px] text-[#52525B]">Lintas 3 channel</p>
                </div>
                <div className="ui-card p-3.5 md:p-4">
                  <p className="text-[13px] text-[#52525B]">Offers Generated</p>
                  <p className="tabular mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em] text-[#09090B]">
                    {offersGenerated}
                  </p>
                  <p className="mt-1.5 text-[13px] text-[#52525B]">Guardrail checked</p>
                </div>
                <div className="ui-card p-3.5 md:p-4">
                  <p className="text-[13px] text-[#52525B]">Outbox Approvals</p>
                  <p className="tabular mt-1 flex items-baseline gap-1.5 leading-none">
                    <span
                      className={`text-[26px] font-semibold tracking-[-0.02em] ${
                        pending > 0 ? "text-[#DC2626]" : "text-[#047857]"
                      }`}
                    >
                      {pending}
                    </span>
                    <span
                      className={`text-[13px] font-medium ${
                        pending > 0 ? "text-[#DC2626]" : "text-[#047857]"
                      }`}
                    >
                      {pending > 0 ? "Pending" : "Clear"}
                    </span>
                  </p>
                  <p
                    className={`mt-1.5 text-[13px] font-medium ${
                      pending > 0 ? "text-[#DC2626]" : "text-[#047857]"
                    }`}
                  >
                    {pending > 0 ? "Action Required" : "Semua ditinjau"}
                  </p>
                </div>
                <div className="ui-card p-3.5 md:p-4">
                  <p className="text-[13px] text-[#52525B]">Deals Closed (Won)</p>
                  <p className="tabular mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em] text-[#09090B]">
                    11
                  </p>
                  <p className="tabular mt-1.5 text-[13px] text-[#52525B]">Rp 184.5M</p>
                </div>
              </div>

              {/* Panels */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-start">
                <div className="min-w-0 xl:col-span-7">
                  <PipelinePanel
                    range={range}
                    onRange={setRange}
                    selected={selectedStage}
                    onSelect={setSelectedStage}
                  />
                </div>
                <div className="min-w-0 xl:col-span-5">
                  <OutboxPanel
                    queue={queue}
                    draftText={draftText}
                    editing={editing}
                    notice={notice}
                    textareaRef={textareaRef}
                    onDraftChange={setDraftText}
                    onToggleEdit={toggleEdit}
                    onApprove={approveCurrent}
                    onReject={rejectCurrent}
                    onReset={resetQueue}
                  />
                </div>
                <div className="min-w-0 xl:col-span-6">
                  <ConversionPanel query={query} />
                </div>
                <div className="min-w-0 xl:col-span-6">
                  <ActivityPanel
                    activities={activities}
                    query={query}
                    calledId={calledId}
                    canRestore={activities.length < INITIAL_ACTIVITIES.length}
                    onCall={callActivity}
                    onRemove={removeActivity}
                    onRename={renameActivity}
                    onRestore={restoreActivities}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Deal state strip (cropped fragment for the how-it-works section)   */
/* ------------------------------------------------------------------ */

const FLOW_STAGES = ["intro", "qualify", "solution", "objection", "close"] as const;

export function DealStateStrip() {
  const [stage, setStage] = useState<(typeof FLOW_STAGES)[number]>("solution");
  const index = FLOW_STAGES.indexOf(stage);

  return (
    <div
      data-ui="deal-state-flow"
      className="ui-card flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4"
    >
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[#09090B]">
          Deal #D-1042 · CV Maju Bersama
        </p>
        <p className="mt-0.5 text-[13px] text-[#52525B]">
          Growth Plan · Rp 2.125.000 · Outbox menunggu approval owner
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {FLOW_STAGES.map((s, i) => {
          const active = i === index;
          const passed = i < index;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStage(s)}
              aria-pressed={active}
              className={`btn-press inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium ${
                active
                  ? "bg-[#2563EB] text-white"
                  : passed
                    ? "bg-[#DBEAFE] text-[#1E40AF]"
                    : "bg-[#F4F4F5] text-[#3F3F46] hover:bg-[#E4E4E7]"
              }`}
            >
              {s}
            </button>
          );
        })}
        <span className="tabular ml-1 inline-flex h-8 items-center rounded-full bg-[#FEF3C7] px-2.5 text-[13px] font-medium text-[#92400E]">
          Tahap {index + 1}/5
        </span>
      </div>
    </div>
  );
}

export type { IconName };
