"use client";

import { useState } from "react";
import { validateOfferPrice } from "@/lib/dealing/state";

const product = { name: "Growth Plan", currency: "IDR", basePrice: 2500000, minPrice: 2000000, maxDiscountPct: 15 };
const rupiah = new Intl.NumberFormat("id-ID");

export function PinnedSimulator() {
  const [discount, setDiscount] = useState(20);
  const check = validateOfferPrice(product, discount);
  const amount = "Rp " + rupiah.format(Math.round(product.basePrice * (1 - discount / 100)));

  return (
    <section id="simulator" aria-labelledby="simulator-heading" className="mx-auto my-3 grid max-w-[84rem] gap-8 rounded-[28px] bg-[#DBEAFE] px-5 py-10 sm:px-8 md:grid-cols-2 md:gap-12 md:p-10 lg:p-14">
      <div>
        <h2 id="simulator-heading" className="type-head max-w-[16ch] text-[#09090B]">Giliran Anda membalas Budi.</h2>
        <p className="type-body mt-5 max-w-[44ch] text-[#52525B]">Budi meminta 20%. Geser diskon tawaran balik Anda dan lihat kapan drafnya siap ditinjau.</p>
        <p className="mt-5 text-sm text-[#52525B]">Simulasi Growth Plan · Harga contoh Rp 2.500.000</p>
      </div>
      <div className="rounded-[22px] border border-[#E2E8F0] bg-white p-5 md:p-8">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="discount-slider" className="font-semibold text-[#09090B]">Diskon tawaran balik Anda</label>
          <span className="type-sub tabular rounded-full bg-[#09090B] px-3 py-0.5 text-[#60A5FA]">{discount}%</span>
        </div>
        <input id="discount-slider" type="range" min={0} max={30} value={discount} aria-valuetext={discount + " persen"} onChange={e => setDiscount(Number(e.target.value))} className="mt-2 h-11 w-full accent-[#2563EB]" />
        <div className="flex justify-between text-xs text-[#52525B]"><span>0%</span><span>Batas paket 15%</span><span>30%</span></div>
        <div aria-live="polite" aria-atomic="true" className="mt-6 border-t border-[#E2E8F0] pt-5">
          <p className="text-sm text-[#52525B]">Harga setelah diskon</p>
          <p className="my-1 text-3xl font-semibold tabular-nums text-[#09090B]">{amount}</p>
          <p className={check.allowed ? "font-semibold text-[#065F46]" : "font-semibold text-[#991B1B]"}>
            {check.allowed ? "Sesuai katalog · Menunggu tinjauan Anda" : "Tawaran melewati batas paket"}
          </p>
          <p className="mt-3 rounded-[16px] bg-[#F1F5F9] p-4 text-[#3F3F46]">
            {check.allowed ? `Draf untuk Budi: “Pak Budi, untuk tim Bapak kami bisa ajukan Growth Plan di ${amount}. Apakah cocok?”` :
              `Tim hanya dapat menawarkan diskon hingga 15% dengan harga minimum Rp 2.000.000. Turunkan tawaran balik untuk menyiapkan draf.`}
          </p>
        </div>
      </div>
    </section>
  );
}
