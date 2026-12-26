import Link from "next/link";
import { Sparkles } from "lucide-react";
import { AurpactMark } from "@/components/AurpactMark";
import { LandingMotion } from "@/components/LandingMotion";
import { LandingChapters } from "@/components/LandingChapters";
import { CtaMonitorCrop, HeroMonitorDemo } from "@/components/NullifyMonitor";
import {
  BentoFeatureGrid,
  CtaWaForm,
  FaqSection,
  SplitOutboxShowcase,
  SplitSimulatorShowcase,
  WorkflowSlider,
} from "@/components/NullifyLandingSections";

export default function HomePage() {
  return (
    <div data-aurpact-landing className="min-h-[100svh] bg-[#f3f1ef] text-black">
      <LandingMotion />
      <LandingChapters />

      <main className="pt-[70px]">
        <section
          id="atas"
          aria-labelledby="hero-heading"
          className="relative overflow-x-clip pb-10 pt-10 sm:pt-14 lg:pb-16 lg:pt-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[16%] h-[320px] opacity-65 sm:h-[420px]"
            style={{
              background:
                "radial-gradient(ellipse 62% 70% at 32% 65%, rgba(255,153,166,0.45), transparent 70%), radial-gradient(ellipse 56% 70% at 72% 60%, rgba(169,144,255,0.38), transparent 72%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-[1270px] px-4 sm:px-8">
            <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.36fr)_minmax(0,0.74fr)] lg:gap-12">
              <div data-landing-motion="rise" className="landing-enter flex flex-col items-start gap-6">
                <span className="inline-flex items-center gap-2 rounded-[10px] border border-[#2e78e6]/40 bg-[#2e78e6]/[0.05] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#2e78e6]">
                  <Sparkles size={14} aria-hidden="true" />
                  AI Integrated
                </span>
                <h1
                  id="hero-heading"
                  className="max-w-[20ch] text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-black sm:text-[46px] lg:max-w-[22ch] lg:text-[54px] lg:tracking-[-0.038em]"
                >
                  Jaga setiap <span className="nullify-gradient-text">negosiasi</span> dengan
                  aturan yang tegas.
                </h1>
              </div>

              <div data-landing-motion="rise" className="landing-enter flex flex-col items-start gap-5 lg:pb-1" style={{ animationDelay: "80ms" }}>
                <p className="max-w-[38ch] text-[15px] leading-[1.6] text-[#636367]">
                  Aurpact memeriksa tawaran diskon terhadap katalog database dan menyiapkan draf
                  balasan di Approval Outbox untuk Anda setujui.
                </p>
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                  <a
                    href="#simulator"
                    className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#0d0d0d]/20 bg-white px-5 text-[15px] font-normal text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_2px_rgba(0,0,0,0.04)] transition-transform hover:scale-[1.02] hover:bg-[#faf9f8]"
                  >
                    <span className="hidden lg:inline">Lihat simulasi</span>
                    <span className="lg:hidden">Coba Simulasi</span>
                  </a>
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#195dc1] bg-[#2e78e6] px-5 text-[15px] font-normal text-white transition-transform hover:scale-[1.02] hover:bg-[#2367ce]"
                  >
                    Masuk Workspace
                  </Link>
                </div>
              </div>
            </div>

            <div data-landing-motion="screen" className="mt-8 sm:mt-10 lg:mt-12">
              <HeroMonitorDemo />
            </div>
          </div>
        </section>

        {/* Horizontal workflow slider */}
        <WorkflowSlider />

        {/* Bento grid + Tabs + 4-column hairline */}
        <BentoFeatureGrid />

        {/* Split feature showcases with monitor frames */}
        <SplitSimulatorShowcase />
        <SplitOutboxShowcase />

        {/* Concise FAQ */}
        <FaqSection />

        <section id="mulai" className="mx-auto max-w-[1270px] px-4 pb-16 pt-6 sm:px-8 lg:pb-24">
          <div
            className="relative grid items-center gap-7 overflow-hidden rounded-[24px] border border-[#0d0d0d]/15 bg-white lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-8"
            style={{
              background:
                "radial-gradient(ellipse 68% 58% at 24% 105%, rgba(114,149,255,0.34), transparent 72%), radial-gradient(ellipse 52% 52% at 62% 110%, rgba(173,164,255,0.28), transparent 70%), #ffffff",
            }}
          >
            <div data-landing-motion="rise" className="relative z-10 flex min-w-0 flex-col items-start gap-5 px-6 pt-8 sm:px-10 sm:pt-12 lg:py-14 lg:pr-0">
              <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06]">
                <AurpactMark size={38} alt="" className="rounded-[9px]" />
              </div>
              <h2 className="text-[32px] font-medium leading-[1.1] tracking-[-0.03em] text-black sm:text-[42px]">
                Bahas <span className="nullify-gradient-text">negosiasi</span> tim Anda dengan
                Auren.
              </h2>
              <p className="max-w-[44ch] text-[15px] leading-[1.6] text-[#636367]">
                Bawa satu contoh produk dan chat pelanggan. Diskusikan aturan diskon dan kebutuhan
                workspace Aurpact langsung lewat WhatsApp.
              </p>
              <CtaWaForm />
            </div>

            <div data-landing-motion="screen" className="relative min-w-0 w-full px-4 pb-8 sm:px-8 lg:px-0 lg:pb-0 lg:pt-8">
              <CtaMonitorCrop />
            </div>
          </div>
        </section>
      </main>

      <footer aria-label="Footer Aurpact" className="bg-white text-black">
        <div data-landing-motion="rise" className="mx-auto max-w-[1270px] px-4 pb-12 pt-14 sm:px-8 lg:pb-16 lg:pt-16">
          <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-start">
            <div className="w-full max-w-[360px] space-y-3">
              <p className="text-[15px] font-semibold text-black">Hubungi Auren</p>
              <CtaWaForm />
              <div className="flex items-center gap-3 pt-2 text-[13px] text-[#636367]">
                <a
                  href="https://wa.me/6281930383099"
                  className="underline decoration-black/20 underline-offset-4 hover:text-black"
                >
                  WhatsApp Bisnis Auren
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:gap-16">
              <div className="flex flex-col gap-2.5 text-[14.5px]">
                <p className="mb-1 font-semibold text-black">Halaman</p>
                <a href="#atas" className="text-[#636367] hover:text-black">
                  Beranda
                </a>
                <a href="#alur-ringkas" className="text-[#636367] hover:text-black">
                  Alur
                </a>
                <a href="#fitur" className="text-[#636367] hover:text-black">
                  Fitur
                </a>
                <a href="#simulator" className="text-[#636367] hover:text-black">
                  Simulasi
                </a>
              </div>

              <div className="flex flex-col gap-2.5 text-[14.5px]">
                <p className="mb-1 font-semibold text-black">Produk</p>
                <a href="#alur" className="text-[#636367] hover:text-black">
                  Approval Outbox
                </a>
                <a href="#simulator" className="text-[#636367] hover:text-black">
                  Guardrail Harga
                </a>
                <a href="#faq" className="text-[#636367] hover:text-black">
                  FAQ
                </a>
              </div>

              <div className="flex flex-col gap-2.5 text-[14.5px]">
                <p className="mb-1 font-semibold text-black">Akses</p>
                <Link href="/login" className="text-[#636367] hover:text-black">
                  Masuk workspace
                </Link>
                <Link href="/signup" className="font-semibold text-black hover:opacity-75">
                  Daftar workspace
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-14 flex flex-col items-start justify-between gap-3 border-t border-black/10 pt-6 text-[12px] uppercase tracking-[0.04em] text-[#636367] sm:flex-row sm:items-center">
            <p>Aurpact oleh Auren</p>
            <p>Cuplikan dashboard lokal</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
