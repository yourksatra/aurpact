import { AurpactMark } from "@/components/AurpactMark";
import { DashboardPreview, DealStateStrip } from "@/components/DashboardPreview";
import { LandingMotion } from "@/components/LandingMotion";
import { InteractiveSectionSync } from "@/components/InteractiveSectionSync";
import { ShowcaseSection } from "@/components/ShowcaseSection";
import { FaqIndex } from "@/components/FaqIndex";

const NAV_LINKS = [
  { href: "#tampilan", label: "Tampilan" },
  { href: "#alur", label: "Alur" },
  { href: "#simulator", label: "Simulator" },
  { href: "#fondasi", label: "Fondasi" },
  { href: "#faq", label: "FAQ" },
] as const;

const HERO_FACTS = [
  { value: "4", label: "tahap deal" },
  { value: "14", label: "draf di Outbox" },
  { value: "3", label: "kanal aktif" },
] as const;

const FLOW_STEPS = [
  {
    name: "Masuk",
    body: "Pesan pertama dari WhatsApp, email, atau Instagram tercatat sebagai percakapan dengan sumber dan sinyal niat.",
    state: "Lead tercatat · CV Maju Bersama",
  },
  {
    name: "Kualifikasi",
    body: "Aturan deterministik membaca niat lalu memajukan state machine percakapan satu tahap pada setiap balasan.",
    state: "Qualify → Solution · niat: price",
  },
  {
    name: "Guardrail",
    body: "Harga dasar, harga lantai, dan batas diskon dicek ke katalog PostgreSQL sebelum draf boleh dibuat.",
    state: "Diskon 20% ditolak · batas 15%",
  },
  {
    name: "Tutup",
    body: "Penawaran dan tautan bayar menunggu persetujuan owner di Approval Outbox, lalu dikirim lewat adapter kanal.",
    state: "Draf 14 menunggu · owner approve",
  },
] as const;

const FOOTER_LINKS = [
  { href: "#tampilan", label: "Tampilan operasional" },
  { href: "#alur", label: "Empat tahap deal" },
  { href: "#simulator", label: "Simulator guardrail" },
  { href: "#fondasi", label: "Fondasi merek" },
  { href: "#faq", label: "Pertanyaan umum" },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-[100svh] bg-[#FAFAFA] text-[#09090B]">
      <LandingMotion />

      {/* Plain header */}
      <header className="flex items-center justify-between gap-4 px-6 pt-6 md:px-10 md:pt-7">
        <a
          href="#atas"
          className="flex items-center gap-2.5 text-[#09090B]"
        >
          <AurpactMark size={36} alt="" />
          <span className="flex flex-col leading-none">
            <span className="text-[17px] font-semibold tracking-[-0.02em]">
              Aurpact
            </span>
            <span className="mt-1 text-[13px] text-[#52525B]">
              Pacta by Auren
            </span>
          </span>
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[15px] text-[#3F3F46] transition-colors hover:text-[#09090B]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <a
          href="#simulator"
          className="btn-press inline-flex h-11 shrink-0 items-center rounded-lg bg-[#2563EB] px-4 text-[15px] font-medium text-white hover:bg-[#1D4ED8]"
        >
          Coba simulator
        </a>
      </header>

      {/* Mobile / tablet navigation row */}
      <nav
        aria-label="Navigasi bagian"
        className="mt-4 flex flex-wrap gap-x-5 gap-y-1 px-6 text-[13px] text-[#3F3F46] md:px-10 lg:hidden"
      >
        {NAV_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="py-0.5 transition-colors hover:text-[#09090B]"
          >
            {link.label}
          </a>
        ))}
      </nav>

      <main id="atas">
        {/* Hero: plain statement upper-left, three operating facts right */}
        <section className="px-6 pt-10 pb-10 md:px-10 md:pt-16 md:pb-12">
          <div className="grid gap-9 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-8">
              <h1 className="type-display text-[#09090B]">
                <span className="block">AI jualan dalam</span>
                <span className="block">kendali Anda.</span>
              </h1>
              <p className="type-body mt-6 max-w-[46ch] text-[#3F3F46]">
                Aurpact mengubah prospek masuk menjadi kesepakatan terverifikasi:
                negosiasi sadar tahap, guardrail harga di database, dan
                persetujuan owner di Outbox.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a
                  href="#simulator"
                  className="btn-press inline-flex h-12 items-center justify-center rounded-lg bg-[#2563EB] px-5 text-[15px] font-medium text-white hover:bg-[#1D4ED8]"
                >
                  Uji simulator guardrail
                </a>
                <a
                  href="#tampilan"
                  className="text-[15px] font-medium text-[#09090B] underline decoration-[#A1A1AA] underline-offset-4 transition-colors hover:decoration-[#09090B]"
                >
                  Lihat dashboard di bawah
                </a>
              </div>
            </div>

            <dl className="flex flex-wrap items-start justify-between gap-5 sm:gap-8 lg:col-span-4 lg:justify-end lg:gap-10">
              {HERO_FACTS.map((fact) => (
                <div key={fact.label} data-reveal="" className="flex flex-col">
                  <dt className="type-micro order-2 mt-1.5 text-[#52525B]">
                    {fact.label}
                  </dt>
                  <dd className="type-stat order-1 text-[#09090B]">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Dashboard fragment */}
        <section
          id="tampilan"
          aria-labelledby="tampilan-heading"
          className="px-6 pt-6 pb-16 md:px-10 md:pt-8 md:pb-24"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <h2
              id="tampilan-heading"
              data-reveal=""
              className="type-head text-[#09090B]"
            >
              <span className="block">Satu layar untuk</span>
              <span className="block">semua deal.</span>
            </h2>
            <p
              data-reveal=""
              className="type-body max-w-[46ch] text-[#3F3F46] lg:pb-1 lg:text-right"
            >
              Pipeline, Approval Outbox, konversi per produk, dan aktivitas
              terbaru duduk di kanvas yang sama. Semua kontrol di bawah ini
              bekerja: jeda Autopilot, jalankan batch, tinjau draf, setujui,
              atau tolak.
            </p>
          </div>

          <div data-reveal="" className="mt-8 md:mt-10">
            <DashboardPreview />
          </div>
        </section>

        {/* How it works: four plain columns + one live deal strip */}
        <section
          id="alur"
          aria-labelledby="alur-heading"
          className="px-6 py-16 md:px-10 md:py-24"
        >
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2
              id="alur-heading"
              data-reveal=""
              className="type-head text-[#09090B] lg:col-span-6"
            >
              Empat tahap deal.
            </h2>
            <p
              data-reveal=""
              className="type-body max-w-[48ch] text-[#3F3F46] lg:col-span-6 lg:col-start-7 lg:justify-self-end lg:pb-1 lg:text-right"
            >
              Setiap prospek melewati urutan yang sama. Tidak ada diskon atau
              tautan bayar yang keluar sebelum guardrail dan owner memberi
              izin.
            </p>
          </div>

          <div className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 md:mt-12 lg:grid-cols-4">
            {FLOW_STEPS.map((step) => (
              <div
                key={step.name}
                data-reveal=""
                className="flex h-full flex-col"
              >
                <h3 className="type-sub text-[#09090B]">{step.name}</h3>
                <p className="type-body mt-2.5 text-[#3F3F46]">{step.body}</p>
                <p className="type-small mt-auto pt-3 font-medium text-[#18181B]">
                  {step.state}
                </p>
              </div>
            ))}
          </div>

          <div data-reveal="" className="mt-10 md:mt-12">
            <DealStateStrip />
          </div>
        </section>

        {/* Simulator, dark brand band, FAQ, cobalt workspace CTA */}
        <InteractiveSectionSync>
          <ShowcaseSection />
          <FaqIndex />
        </InteractiveSectionSync>
      </main>

      {/* Clean footer on a quiet slate field */}
      <footer
        aria-label="Footer Aurpact"
        className="bg-[#F1F5F9] px-6 py-12 md:px-10 md:py-16"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <a href="#atas" className="inline-flex items-center gap-2.5">
              <AurpactMark size={36} alt="" />
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-[#09090B]">
                Aurpact
              </span>
            </a>
            <p className="type-body mt-4 max-w-[34ch] text-[#09090B]">
              Pacta by Auren. Perjanjian antara tim penjualan manusia dan agen
              AI yang terukur.
            </p>
          </div>

          <div className="lg:col-span-3">
            <p className="type-small font-medium text-[#09090B]">
              Bagian halaman
            </p>
            <ul className="type-small mt-3 space-y-2 text-[#3F3F46]">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="transition-colors hover:text-[#09090B]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-4">
            <p className="type-small font-medium text-[#09090B]">Operasional</p>
            <p className="type-small mt-3 text-[#3F3F46]">
              Aurenco Internal · Phase 0
            </p>
            <p className="type-small mt-2 text-[#3F3F46]">
              Repositori:{" "}
              <a
                href="https://github.com/yourksatra/aurpact"
                target="_blank"
                rel="noreferrer"
                className="font-medium break-words text-[#2563EB] underline decoration-[#93C5FD] underline-offset-4 transition-colors hover:decoration-[#2563EB]"
              >
                github.com/yourksatra/aurpact
              </a>
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="type-micro text-[#52525B]">
            © 2026 Aurenco. Aurpact masih dalam tahap Phase 0 untuk operasional
            internal.
          </p>
          <a
            href="#atas"
            className="type-small self-start font-medium text-[#09090B] underline decoration-[#A1A1AA] underline-offset-4 transition-colors hover:decoration-[#09090B] sm:self-auto"
          >
            Kembali ke atas
          </a>
        </div>
      </footer>
    </div>
  );
}
