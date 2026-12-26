import { LandingChapters } from "@/components/LandingChapters";
import Link from "next/link";
import { AurpactMark } from "@/components/AurpactMark";
import { HeroOutboxFragment } from "@/components/HeroOutboxFragment";
import { DealStateStrip } from "@/components/DealStateStrip";
import { InteractiveSectionSync } from "@/components/InteractiveSectionSync";
import { FaqIndex } from "@/components/FaqIndex";

export default function HomePage() {
  return (
    <div className="min-h-[100svh] bg-[#DDE3E8] text-[#1F242A]">
      {/* Plain header */}
      <header className="flex items-center justify-between gap-2 px-4 py-4 sm:px-7 md:px-10">
        <a
          href="#atas"
          className="flex items-center gap-2.5 text-[#1F242A]"
        >
          <AurpactMark size={36} alt="" />
          <span className="flex flex-col leading-none">
            <span className="text-[17px] font-semibold tracking-[-0.02em]">
              Aurpact
            </span>
            <span className="mt-1 text-[13px] text-[#525A62]">
              oleh Aurenco
            </span>
          </span>
        </a>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#F1F4F6]"
          >
            Masuk
          </Link>
        </div>
      </header>

      <LandingChapters />
      <main className="[&_section[id]]:scroll-mt-14">
        <section id="atas" className="scroll-mt-14 px-6 pt-10 pb-14 md:px-10 md:pt-16 md:pb-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
            <div className="lg:col-span-6">
              <h1 className="type-display settle text-[#1F242A]">
                <span className="block">“Kalau untuk tim,</span>
                <span className="block">bisa kurang 20%?”</span>
              </h1>
              <p className="type-body settle mt-6 max-w-[46ch] text-[#525A62]">
                Tim penjualan Anda menunggu keputusan. Budi siap membeli untuk satu tim jika harganya cocok. Berapa yang boleh Anda janjikan?
              </p>
            </div>

            <div className="settle lg:col-span-6 lg:pt-2">
              <HeroOutboxFragment />
            </div>
          </div>
        </section>

        <section
          id="deskripsi"
          aria-labelledby="deskripsi-heading"
          className="mx-3 mt-2 grid gap-6 rounded-[28px] bg-[#2E343B] px-6 py-12 text-white sm:mx-6 md:mx-10 md:grid-cols-2 md:gap-12 md:px-10 md:py-16"
        >
          <h2 id="deskripsi-heading" className="type-head max-w-[18ch]">Berapa harga yang boleh tim Anda janjikan?</h2>
          <p className="type-body max-w-[54ch] self-center text-[#CBD5E1]">
            Di harga Rp 2 juta, tawaran Budi persis menyentuh harga minimum. Jika tim langsung mengiyakan, potongannya Rp 125.000 lebih besar dari yang diizinkan katalog. Aurpact membantu tim memeriksa batas harga dan diskon sebelum menyiapkan balasan untuk Anda tinjau.
          </p>
        </section>

        <section
          id="alur"
          aria-labelledby="alur-heading"
          className="border-y border-[#C8D0D8] bg-[#DDE3E8] px-6 py-16 md:px-10 md:py-20"
        >
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2
              id="alur-heading"
              className="type-head settle text-[#1F242A] lg:col-span-6"
            >
              Berapa yang bisa ditawarkan ke Budi?
            </h2>
            <p
              className="type-body max-w-[48ch] text-[#525A62] lg:col-span-6 lg:col-start-7 lg:justify-self-end lg:pb-1 lg:text-right"
            >
              Ikuti satu percakapan dari permintaan pertama hingga draf balasan. Setelah itu, coba sendiri dengan angka yang berbeda.
            </p>
          </div>

          <DealStateStrip />
          <div>
            <a href="#simulator" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#F8F000] px-5 font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200]">Coba buat tawaran balik ↓</a>
          </div>
        </section>

        {/* Simulator, FAQ, yellow workspace CTA */}
        <InteractiveSectionSync>
          <FaqIndex />
        </InteractiveSectionSync>
      </main>

      {/* Clean footer on a charcoal field */}
      <footer
        aria-label="Footer Aurpact"
        className="bg-[#2E343B] px-6 py-12 text-white md:px-10 md:py-16"
      >
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <AurpactMark size={36} alt="" />
            <span className="font-semibold text-white">Aurpact oleh Aurenco</span>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-[#CBD5E1]">
            <a href="https://wa.me/6281930383099" className="underline decoration-[#94A3B8] underline-offset-4 hover:text-white">WhatsApp Bisnis Aurenco</a>
            <Link href="/login" className="underline decoration-[#94A3B8] underline-offset-4 hover:text-white">Masuk ke workspace</Link>
            <Link href="/signup" className="underline decoration-[#94A3B8] underline-offset-4 hover:text-white">Daftar workspace</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
