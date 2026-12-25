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
    q: "Apa saja yang sudah berjalan di Phase 0 sekarang?",
    a: "Fondasi Next.js, schema Prisma PostgreSQL, state machine negosiasi, guardrail diskon, kontrak adapter mock, unit test bawaan Node, serta simulator interaktif pada halaman ini.",
  },
] as const;

export function FaqIndex() {
  const [active, setActive] = useState(0);

  return (
    <section id="faq" className="bg-[#FAFAFA]">
      <div className="grid gap-10 px-6 py-20 md:px-10 lg:grid-cols-12 lg:gap-12 lg:py-28">
        <div className="lg:col-span-5">
          <h2
            data-reveal=""
            className="text-[22px] font-semibold text-[#09090B]"
          >
            Pertanyaan umum
          </h2>

          <ul className="mt-6 space-y-4">
            {FAQS.map((item, idx) => {
              const selected = idx === active;
              return (
                <li key={item.q} data-reveal="">
                  <button
                    type="button"
                    onClick={() => setActive(idx)}
                    onMouseEnter={() => setActive(idx)}
                    onFocus={() => setActive(idx)}
                    className="flex w-full items-start gap-3.5 text-left text-[17px] leading-snug"
                    style={{
                      color: selected ? "#09090B" : "#52525B",
                      fontWeight: selected ? 600 : 400,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: selected ? "#2563EB" : "#A1A1AA",
                      }}
                    />
                    <span>{item.q}</span>
                  </button>

                  {selected && (
                    <p className="mt-3 pl-5 text-[17px] leading-relaxed text-[#09090B] lg:hidden">
                      {item.a}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="hidden lg:col-span-7 lg:block">
          <div className="sticky top-24 rounded-xl bg-[#F1F5F9] p-10">
            <p className="max-w-[36ch] text-[clamp(1.375rem,1.8vw,1.625rem)] leading-[1.35] text-[#09090B]">
              {FAQS[active].a}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
