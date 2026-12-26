"use client";

import { useEffect, useState } from "react";

const chapters = [
  ["atas", "Pesan Budi"],
  ["deskripsi", "Manfaat"],
  ["alur", "Negosiasi"],
  ["simulator", "Demo"],
  ["faq", "Pertanyaan"],
  ["mulai", "Penawaran"],
] as const;

export function LandingChapters() {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const sections = chapters.map(([id]) => document.getElementById(id));
    let frame = 0;
    function update() {
      frame = 0;
      const atBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let visible = atBottom ? sections.length - 1 : 0;
      if (!atBottom) {
        sections.forEach((section, i) => {
          if (section && section.getBoundingClientRect().top <= window.innerHeight * 0.35) visible = i;
        });
      }
      setCurrent(visible);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="sticky top-0 z-20 flex h-8 items-center border-y border-[#C8D0D8] bg-[#DDE3E8]/95 px-6 text-xs text-[#525A62] backdrop-blur md:px-10">
      <p>Bab {current + 1} dari {chapters.length} · {chapters[current][1]}</p>
    </div>
  );
}
