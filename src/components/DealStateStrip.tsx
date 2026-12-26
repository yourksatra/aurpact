"use client";

import { useEffect, useRef, useState } from "react";

const scenes = [
  { title: "Mulai dari harga katalog", body: "Dari harga Rp 2.500.000, potongan yang diminta Budi senilai Rp 500.000. Tim Anda perlu memeriksa dua aturan sebelum menjawab.", label: "Harga katalog", amount: "Rp 2.500.000", note: "Growth Plan · Permintaan masuk" },
  { title: "Diskonnya pas di harga minimum. Boleh dikirim?", body: "Potongan 20% membawa harga ke Rp 2.000.000. Sepintas angkanya aman. Tapi batas diskon paket ini 15%. Jika tim langsung mengiyakan, selisihnya Rp 125.000 dari penawaran yang diizinkan.", label: "Permintaan Budi · 20%", amount: "Rp 2.000.000", note: "Melewati batas diskon 15%" },
  { title: "Tim punya angka untuk ditawarkan kembali", body: "Pada diskon 15%, harga menjadi Rp 2.125.000. Angka ini memenuhi batas diskon dan harga minimum. Tim bisa melanjutkan percakapan dengan Budi.", label: "Tawaran balik · 15%", amount: "Rp 2.125.000", note: "Memenuhi kedua aturan katalog" },
  { title: "Balasannya siap Anda tinjau", body: "“Pak Budi, untuk Growth Plan kami bisa ajukan Rp 2.125.000. Apakah angka ini cocok untuk tim Bapak?” Anda bisa membaca drafnya sebelum memberi persetujuan.", label: "Draf untuk JATA Studio", amount: "Rp 2.125.000", note: "Menunggu tinjauan Anda" },
] as const;

export function DealStateStrip() {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const rows = Array.from(list.current?.children ?? []);
    if (!rows.length) return;
    let frame = 0;
    function update() {
      frame = 0;
      const readingLine = window.innerHeight * 0.55;
      setActive(Math.max(0, rows.filter(row => row.getBoundingClientRect().top <= readingLine).length - 1));
    }
    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    update();
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      cancelAnimationFrame(frame);
    };
  }, []);

  const scene = scenes[active];
  return (
    <div data-ui="deal-state-flow" className="mt-10 grid items-start gap-8 lg:grid-cols-2 lg:gap-16">
      <aside aria-label="Ringkasan penawaran" className="sticky top-8 z-10 rounded-[22px] bg-[#2E343B] px-5 py-4 text-white shadow-[0_10px_30px_rgba(31,36,42,0.18)] lg:top-16 lg:p-8">
        <div className="flex items-center justify-between gap-3 text-[13px] text-[#CBD5E1]">
          <span>{scene.label}</span><span className="tabular-nums">{active + 1} / {scenes.length}</span>
        </div>
        <p className="my-1 text-2xl font-semibold tabular-nums text-[#F8F000] lg:my-4 lg:text-5xl">{scene.amount}</p>
        <p className="text-sm text-[#CBD5E1]">{scene.note}</p>
      </aside>
      <ol ref={list} className="divide-y divide-[#C8D0D8]">
        {scenes.map((item, i) => (
          <li key={item.title} className="py-8 first:pt-0 lg:py-14">
            <h3 className="type-sub text-[#1F242A]"><span className="mr-2 text-[#525A62]">{i + 1}.</span>{item.title}</h3>
            <p className="type-body mt-3 max-w-[48ch] text-[#525A62]">{item.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
