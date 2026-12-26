"use client";

import { useState } from "react";

const FAQS = [
  {
    q: "Apa bedanya Aurpact dengan alat outreach biasa?",
    a: "Alat outreach umumnya berhenti setelah pesan pertama dikirim. Aurpact mengelola percakapan dua arah dari kualifikasi hingga kesepakatan harga dan link pembayaran, sambil menjaga agar seluruh penawaran tetap dalam kendali owner.",
  },
  {
    q: "Bagaimana cara mencegah AI memberi diskon sembarangan?",
    a: "Harga dasar, harga lantai, dan batas diskon maksimal disimpan di tabel produk PostgreSQL. Setiap angka yang diusulkan model diverifikasi kode backend sebelum draf bisa masuk ke Approval Outbox.",
  },
  {
    q: "Kenapa channel dan payment dibuat sebagai adapter?",
    a: "Operasional tiap bisnis berbeda. Dengan memisahkan logika dealing dari ChannelAdapter dan PaymentAdapter, Anda bisa menguji seluruh alur di simulator hari ini lalu memasang WhatsApp, Email, Midtrans, Xendit, atau Stripe belakangan.",
  },
  {
    q: "Apakah aman dipakai internal Aurenco lalu dijual ke klien?",
    a: "Ya. Aurpact ditulis bersih dalam satu stack TypeScript tanpa ketergantungan lisensi AGPL pihak ketiga dan sudah memiliki isolasi multi-tenant berbasis Workspace sejak Phase 0.",
  },
  {
    q: "Bagaimana fondasi operasional Aurpact disusun?",
    a: "Fondasi inti mencakup Next.js 16 App Router, schema Prisma PostgreSQL, state machine negosiasi, guardrail diskon, kontrak adapter mock, unit test bawaan Node, serta simulator interaktif dan katalog produk untuk tim internal.",
  },
] as const;

export function FaqIndex() {
  const [active, setActive] = useState(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-slate-300 px-6 py-16 md:px-10 md:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <h2
            id="faq-heading"
            className="type-head settle text-[#09090B]"
          >
            Pertanyaan umum.
          </h2>

          <ul className="mt-6 space-y-3">
            {FAQS.map((item, idx) => {
              const selected = idx === active;
              return (
                <li key={item.q}>
                  <button
                    type="button"
                    onClick={() => setActive(idx)}
                    onMouseEnter={() => setActive(idx)}
                    onFocus={() => setActive(idx)}
                    aria-pressed={selected}
                    className="type-body flex w-full items-start gap-3.5 py-1 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-[9px] h-2 w-2 shrink-0 rounded-full transition-colors ${
                        selected ? "bg-[#2563EB]" : "bg-[#A1A1AA]"
                      }`}
                    />
                    <span
                      className={`transition-colors ${
                        selected
                          ? "font-medium text-[#09090B]"
                          : "text-[#52525B] hover:text-[#09090B]"
                      }`}
                    >
                      {item.q}
                    </span>
                  </button>

                  {selected && (
                    <p className="answer-swap type-body mt-2 max-w-[48ch] pl-[22px] text-[#09090B] lg:hidden">
                      {item.a}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="hidden lg:col-span-7 lg:block">
          <div className="sticky top-24 rounded-xl bg-[#F1F5F9] p-8 xl:p-10">
            <p
              key={active}
              className="answer-swap type-lead max-w-[34ch] text-[#09090B]"
            >
              {FAQS[active].a}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
