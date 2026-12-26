"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { BatteryMedium, Pause, Play, Wifi } from "lucide-react";
import { validateOfferPrice } from "@/lib/dealing/state";

const screens = {
  overview: { title: "Overview", alt: "Dashboard Aurpact dengan delapan lead, delapan tahap pipeline, dan aktivitas workspace lokal." },
  inbound: { title: "Leads", alt: "Halaman Leads Aurpact dengan pesan Budi yang meminta diskon 20 persen." },
  blocked: { title: "Simulator", alt: "Simulator dashboard Aurpact menolak diskon 20 persen." },
  allowed: { title: "Simulator", alt: "Simulator dashboard Aurpact menyetujui tawaran balik 15 persen seharga Rp 2.125.000." },
  outbox: { title: "Approval Outbox", alt: "Modal Approval Outbox Aurpact membandingkan draf AI dan versi edit pemilik." },
  sent: { title: "Approval Outbox", alt: "Approval Outbox Aurpact menampilkan draf yang sudah dikirim lewat adapter mock." },
  paid: { title: "Offers", alt: "Halaman Penawaran Aurpact dengan status pembayaran Lunas." },
} as const;

type Screen = keyof typeof screens;

const steps = [
  { screen: "overview", label: "Overview", note: "Ringkasan workspace lokal dengan delapan lead di delapan tahap pipeline." },
  { screen: "inbound", label: "Leads", note: "Budi meminta diskon 20% untuk Growth Plan." },
  { screen: "blocked", label: "Guardrail", note: "Simulator menolak diskon 20% karena batas katalog adalah 15%." },
  { screen: "outbox", label: "Outbox", note: "Owner meninjau draf AI dan versi edit sebelum menyetujui balasan." },
  { screen: "paid", label: "Payment", note: "Penawaran workspace dengan pembayaran berstatus Lunas." },
] as const;

const product = {
  name: "Growth Plan", currency: "IDR", basePrice: 2500000, minPrice: 2000000, maxDiscountPct: 15,
};
const rupiah = new Intl.NumberFormat("id-ID");

function MonitorFrame({ screen, eager = false, crop, children }: {
  screen: Screen;
  eager?: boolean;
  crop?: "start" | "end";
  children?: ReactNode;
}) {
  const { title, alt } = screens[screen];

  return (
    <figure className="mx-auto w-full min-w-0">
      <div className="landing-monitor-crop" data-monitor-crop={crop}>
        <div className="landing-monitor-device">
          <div
            data-monitor-display
            className="relative aspect-video rounded-[12px] bg-[#09090B] shadow-[0_24px_56px_-22px_#09090B73] sm:rounded-[17px]"
          >
            <div className="absolute inset-1 flex min-h-0 flex-col overflow-hidden rounded-[8px] bg-[#DBEAFE] sm:inset-[7px] sm:rounded-[11px]">
              <div className="@container shrink-0">
                <div className="border-b border-[#CBD5E1] bg-[#F1F5F9]">
                  <div data-monitor-menubar className="landing-monitor-menu flex min-h-[23px] items-center justify-between gap-2 px-2 text-[10px] leading-none text-[#09090B] sm:min-h-7 sm:px-3 sm:text-[11px]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Image src="/brand/icon-acsent-160.jpg" alt="" width={14} height={14} unoptimized className="size-3.5 shrink-0 rounded-[4px]" />
                      <span className="shrink-0 font-semibold">macOS</span>
                      <span className="truncate border-l border-[#CBD5E1] pl-1.5 font-medium">Aurpact</span>
                      <span className="hidden items-center gap-3 pl-2 text-[#3F3F46] @min-[380px]:flex" aria-hidden="true">
                        <span>Workspace</span><span>View</span><span>Help</span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Wifi size={12} aria-hidden="true" className="hidden @min-[380px]:block" />
                      <BatteryMedium size={14} aria-hidden="true" className="hidden @min-[380px]:block" />
                      <time data-monitor-date dateTime="2026-12-26T09:15:00+07:00" className="shrink-0 whitespace-nowrap tabular-nums">
                        Sab 26 Des · 09.15
                      </time>
                    </span>
                  </div>
                </div>
              </div>

              <div className="landing-monitor-desktop min-h-0 flex-1 bg-[linear-gradient(135deg,#BFDBFE_0%,#F1F5F9_52%,#C7D2FE_100%)] p-1.5 sm:p-2.5 lg:p-3">
                <div className="landing-monitor-window mx-auto flex h-full min-h-0 max-w-full flex-col overflow-hidden rounded-[6px] bg-[#FAFAFA] shadow-[0_10px_32px_#18181B36] sm:rounded-[9px]">
                  <div className="flex h-[var(--landing-window-title)] shrink-0 items-center gap-1.5 border-b border-[#E2E8F0] bg-white px-2 text-[9px] font-medium text-[#3F3F46] sm:gap-2 sm:text-[10px]">
                    <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                      <span className="size-[6px] rounded-full bg-[#EF4444] sm:size-2" />
                      <span className="size-[6px] rounded-full bg-[#F59E0B] sm:size-2" />
                      <span className="size-[6px] rounded-full bg-[#10B981] sm:size-2" />
                    </span>
                    <span className="truncate">{title} · Aurpact</span>
                  </div>
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <Image
                      key={screen}
                      src={`/demo/aurpact-dashboard/${screen}.webp`}
                      alt={alt}
                      width={1440}
                      height={900}
                      unoptimized
                      loading={eager ? "eager" : "lazy"}
                      fetchPriority={eager ? "high" : "auto"}
                      draggable={false}
                      className="landing-monitor-shot block h-full w-full object-contain object-top"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div aria-hidden="true" className="landing-monitor-stand">
            <span className="landing-monitor-stand-stem" />
            <span className="landing-monitor-stand-foot" />
          </div>
        </div>
      </div>
      {children}
    </figure>
  );
}

export function HeroMonitorDemo() {
  const wrap = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [motion, setMotion] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const step = steps[index];

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotion(!preference.matches);
    sync();
    preference.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    if (wrap.current) observer.observe(wrap.current);
    return () => {
      preference.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!motion || !playing || !visible) return;
    const timer = window.setInterval(() => setIndex(value => (value + 1) % steps.length), 4300);
    return () => window.clearInterval(timer);
  }, [motion, playing, visible]);

  return (
    <div ref={wrap} className="mx-auto w-full" data-dashboard-monitor>
      <MonitorFrame screen={step.screen} eager={index === 0}>
        <figcaption className="mt-4 flex flex-col items-center gap-2 text-center">
          <p className="text-sm text-[#3F3F46]">{step.note}</p>
          <div role="group" aria-label="Tahap demo dashboard" className="flex flex-wrap items-center justify-center gap-1">
            {steps.map(({ label }, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={i === index}
                onClick={() => {
                  setIndex(i);
                  setPlaying(false);
                }}
                className={`min-h-10 rounded-full px-3 text-xs font-medium ${i === index ? "bg-[#2563EB] text-white" : "bg-white text-[#3F3F46] hover:bg-[#E2E8F0]"}`}
              >
                {label}
              </button>
            ))}
            {motion && (
              <button type="button" aria-label={playing ? "Jeda demo" : "Putar demo"} onClick={() => setPlaying(value => !value)}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#09090B] hover:bg-[#E2E8F0]">
                {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              </button>
            )}
          </div>
        </figcaption>
      </MonitorFrame>
    </div>
  );
}

export function demoOffer(discount: number) {
  const check = validateOfferPrice(product, discount);
  const price = Math.round(product.basePrice * (1 - discount / 100));
  return { ...check, priceLabel: "Rp " + rupiah.format(price) };
}

export function SimulatorMonitorDemo({ allowed }: { allowed: boolean }) {
  return <MonitorFrame screen={allowed ? "allowed" : "blocked"} />;
}

export type OutboxScreen = "outbox" | "sent" | "paid";

export function OutboxMonitorDemo({ screen }: { screen: OutboxScreen }) {
  return <MonitorFrame screen={screen} />;
}

export function CtaMonitorCrop() {
  return <MonitorFrame screen="overview" crop="end" />;
}
