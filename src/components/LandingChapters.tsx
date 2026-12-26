"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { AurpactMark } from "@/components/AurpactMark";

const NAV_LINKS = [
  { href: "#atas", label: "Beranda" },
  { href: "#alur-ringkas", label: "Alur" },
  { href: "#fitur", label: "Fitur" },
  { href: "#simulator", label: "Simulasi" },
  { href: "#faq", label: "FAQ" },
] as const;

export function LandingChapters() {
  const [active, setActive] = useState("#atas");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const ids = ["atas", "alur-ringkas", "fitur", "simulator", "alur", "faq"];
    let frame = 0;

    function update() {
      frame = 0;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 180) current = id;
      }
      setActive(current === "alur" ? "#alur-ringkas" : `#${current}`);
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
    <header className="fixed inset-x-0 top-0 z-40 h-[70px] border-b border-black/10 bg-[#f3f1ef]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1270px] items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex items-center gap-10 lg:gap-16">
          <a
            href="#atas"
            onClick={() => setOpen(false)}
            aria-label="Aurpact — ke atas"
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[11px] bg-white shadow-[0_3px_10px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06] transition-transform hover:scale-[1.03]"
          >
            <AurpactMark size={30} alt="" className="rounded-[7px]" />
          </a>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1.5 lg:flex">
            {NAV_LINKS.map((item) => {
              const isCurrent = active === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent ? "location" : undefined}
                  className={`rounded-lg px-3 py-1.5 text-[15px] transition-colors ${
                    isCurrent
                      ? "font-semibold text-black"
                      : "font-normal text-[#636367] hover:bg-black/[0.04] hover:text-black"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2.5 lg:flex">
            <Link
              href="/signup"
              className="inline-flex h-9 items-center rounded-[8px] px-3 text-[15px] font-normal text-[#636367] transition-colors hover:text-black"
            >
              Daftar
            </Link>
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-[8px] border border-[#0d0d0d]/20 bg-white px-4 text-[15px] font-normal text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:bg-[#faf9f8]"
            >
              Masuk
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-black/10 bg-white text-black lg:hidden"
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Navigasi seluler"
          className="border-b border-black/10 bg-[#f3f1ef] px-4 pb-5 pt-2 shadow-lg lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2.5 text-[15px] ${
                  active === item.href
                    ? "bg-white font-semibold text-black"
                    : "text-[#636367]"
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Link
              href="/signup"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#0d0d0d]/20 bg-white text-[15px] text-black"
            >
              Daftar
            </Link>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#195dc1] bg-[#2e78e6] text-[15px] text-white"
            >
              Masuk
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
