"use client";

import { useState } from "react";

const PANELS = [
  {
    id: "dashboard",
    title: "Dashboard Operasional",
    summary:
      "Ringkasan prospek masuk, negosiasi aktif, antrean persetujuan owner, dan total kesepakatan won dalam satu layar.",
    image: "/brand/UI-refrence.jpeg",
    alt: "Referensi antarmuka dashboard operasional Aurpact dengan grafik pipeline dan Approval Outbox",
    width: 1408,
    height: 768,
    metricLabel: "Pipeline Aktif",
    metricValue: "5 tahap terukur",
  },
  {
    id: "palette",
    title: "Sistem Warna Brand",
    summary:
      "Token Obsidian, Cobalt AI Accent, dan status Emerald/Amber/Rose dirancang konsisten untuk mode operasional harian.",
    image: "/brand/color-plate.jpeg",
    alt: "Pelat sistem warna resmi Aurpact mencakup Obsidian, Cobalt, dan status transaksi",
    width: 1408,
    height: 1056,
    metricLabel: "Token Inti",
    metricValue: "Obsidian + Cobalt",
  },
  {
    id: "mark-accent",
    title: "Identitas Visual Aksen",
    summary:
      "Simbol Pacta by Auren memadukan garis kesepakatan miring dan titik transaksi pada latar Cobalt untuk kanal digital.",
    image: "/brand/icon-acsent-typografi.jpeg",
    alt: "Logo Aurpact Pacta by Auren dengan ikon biru Cobalt dan tipografi putih",
    width: 1024,
    height: 1024,
    metricLabel: "Makna Nama",
    metricValue: "Latin: Pactum",
  },
  {
    id: "mark-dark",
    title: "Identitas Visual Obsidian",
    summary:
      "Varian kontras gelap untuk mode operasional, dokumentasi teknis, serta header workspace multi-tenant Aurenco.",
    image: "/brand/icon-black-typografi.jpeg",
    alt: "Logo Aurpact Pacta by Auren versi Obsidian gelap",
    width: 1024,
    height: 1024,
    metricLabel: "Arsitektur",
    metricValue: "Single-Stack TS",
  },
] as const;

export function ShowcaseSection() {
  const [activeId, setActiveId] = useState<string>(PANELS[0].id);
  const current = PANELS.find((p) => p.id === activeId) ?? PANELS[0];
  const secondary = PANELS.filter((p) => p.id !== current.id).slice(0, 2);

  return (
    <section id="tampilan" className="bg-[#09090B] text-white">
      <div className="px-6 py-20 md:px-10 md:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2
            data-reveal=""
            className="text-[clamp(2rem,2.8vw,2.75rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-white"
          >
            Tampilan sistem
          </h2>

          <div className="flex flex-wrap gap-2">
            {PANELS.map((panel) => {
              const selected = panel.id === current.id;
              return (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => setActiveId(panel.id)}
                  className="btn-press rounded-md px-3.5 py-2 text-[14px] font-medium"
                  style={{
                    backgroundColor: selected ? "#2563EB" : "#18181B",
                    color: "#FFFFFF",
                  }}
                >
                  {panel.title}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="shutter-frame rounded-xl bg-[#18181B]">
              <img
                key={current.id}
                src={current.image}
                alt={current.alt}
                width={current.width}
                height={current.height}
                className="shutter-img block h-auto w-full object-cover"
              />
            </div>
          </div>

          <div className="space-y-6 lg:col-span-4">
            <div data-reveal="">
              <h3 className="text-[22px] font-semibold leading-snug text-white">
                {current.title}
              </h3>
              <p className="mt-3 text-[17px] leading-relaxed text-[#E4E4E7]">
                {current.summary}
              </p>
            </div>

            <div
              data-reveal=""
              data-ui="showcase-meta"
              className="p-4"
              style={{ backgroundColor: "#18181B", borderColor: "#27272A", color: "#FFFFFF" }}
            >
              <p className="text-[14px] text-[#A1A1AA]">{current.metricLabel}</p>
              <p className="mt-1 text-[17px] font-semibold text-white">
                {current.metricValue}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {secondary.map((panel) => (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => setActiveId(panel.id)}
                  aria-label={`Lihat ${panel.title}`}
                  className="btn-press overflow-hidden rounded-lg bg-[#18181B] p-1.5 text-left"
                >
                  <img
                    src={panel.image}
                    alt={panel.alt}
                    width={panel.width}
                    height={panel.height}
                    loading="lazy"
                    className="aspect-[4/3] h-auto w-full rounded-md object-cover"
                  />
                  <span className="mt-2 block text-[14px] font-medium text-[#E4E4E7]">
                    {panel.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
