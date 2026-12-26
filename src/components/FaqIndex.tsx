"use client";

import { useState } from "react";

const FAQS = [
  {
    q: "Bisakah setiap produk punya batas diskon sendiri?",
    a: "Bisa. Setiap produk memiliki harga dasar, harga minimum, dan persentase diskon maksimal. Penawaran harus memenuhi kedua batas tersebut.",
  },
  {
    q: "Apakah demo mengirim pesan ke pelanggan saya?",
    a: "Semua percakapan di demo memakai data contoh. Anda bisa mencoba beberapa tawaran dan membaca hasilnya tanpa menghubungi pelanggan atau membuat tagihan.",
  },
  {
    q: "Apakah Rp 2.500.000 itu harga layanan Aurpact?",
    a: "Angka itu adalah harga produk contoh dalam simulasi. Untuk mendapatkan penawaran layanan Aurpact, bicarakan katalog dan alur persetujuan tim Anda dengan Aurenco melalui WhatsApp.",
  },
  {
    q: "Apa yang perlu saya siapkan untuk memakai Aurpact?",
    a: "Siapkan satu produk, harga jual, batas diskon, dan contoh pertanyaan yang sering diajukan pelanggan. Gunakan contoh itu untuk mendiskusikan kebutuhan tim dengan Aurenco.",
  },
] as const;

export function FaqIndex() {
  const [active, setActive] = useState(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-[#C8D0D8] px-6 py-16 md:px-10 md:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <h2
            id="faq-heading"
            className="type-head settle text-[#1F242A]"
          >
            Siap mencoba dengan produk Anda?
          </h2>

          <p className="type-body mt-4 max-w-[46ch] text-[#525A62]">Di demo tadi, Growth Plan punya batas 15%. Untuk tim Anda, mulailah dari produk yang paling sering ditawar pelanggan.</p>
          <ul className="mt-6 space-y-3">
            {FAQS.map((item, idx) => {
              const selected = idx === active;
              return (
                <li key={item.q}>
                  <button
                    type="button"
                    onClick={() => setActive(idx)}
                    aria-pressed={selected}
                    className="type-body flex w-full items-start gap-3.5 py-1 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-[9px] h-2.5 w-2.5 shrink-0 rounded-full transition-colors ${
                        selected ? "bg-[#F8F000] ring-1 ring-[#1F242A]" : "bg-[#94A3B8]"
                      }`}
                    />
                    <span
                      className={`transition-colors ${
                        selected
                          ? "font-semibold text-[#1F242A]"
                          : "text-[#525A62] hover:text-[#1F242A]"
                      }`}
                    >
                      {item.q}
                    </span>
                  </button>

                  {selected && (
                    <p className="answer-swap type-body mt-2 max-w-[48ch] pl-[23px] text-[#1F242A] lg:hidden">
                      {item.a}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <a href="#mulai" className="mt-6 inline-flex min-h-11 items-center font-semibold text-[#1F242A] underline decoration-[#1F242A]/30 underline-offset-4 hover:decoration-[#1F242A]">Bahas produk saya dengan Aurenco →</a>
        </div>

        <div className="hidden lg:col-span-7 lg:block">
          <div className="sticky top-24 rounded-[22px] border border-[#C8D0D8] bg-white p-8 xl:p-10">
            <p
              key={active}
              className="answer-swap type-lead max-w-[34ch] text-[#1F242A]"
            >
              {FAQS[active].a}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
