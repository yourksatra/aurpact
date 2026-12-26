import Link from "next/link";
import { AurpactMark } from "@/components/AurpactMark";
import { HeroOutboxFragment } from "@/components/HeroOutboxFragment";
import { DealStateStrip } from "@/components/DealStateStrip";
import { InteractiveSectionSync } from "@/components/InteractiveSectionSync";
import { FaqIndex } from "@/components/FaqIndex";

const NAV_LINKS = [
  { href: "#deskripsi", label: "Tentang Aurpact" },
  { href: "#alur", label: "Alur" },
  { href: "#simulator", label: "Simulator" },
  { href: "#faq", label: "FAQ" },
] as const;

const HERO_FACTS = [
  { value: "4", label: "tahap alur deal" },
  { value: "15%", label: "batas diskon" },
  { value: "2", label: "adapter mock" },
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
    state: "Outbox pending · owner approve",
  },
] as const;

const FOOTER_LINKS = [
  { href: "#deskripsi", label: "Tentang Aurpact" },
  { href: "#alur", label: "Empat tahap deal" },
  { href: "#simulator", label: "Simulator guardrail" },
  { href: "#faq", label: "Pertanyaan umum" },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-[100svh] bg-[#FAFAFA] text-[#09090B]">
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

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href="/login"
            className="hidden h-11 items-center rounded-lg px-3.5 text-[15px] font-medium text-[#09090B] transition-colors hover:bg-[#F4F4F5] sm:inline-flex"
          >
            Masuk
          </Link>
          <a
            href="#simulator"
            className="btn-press inline-flex h-11 shrink-0 items-center rounded-lg bg-[#2563EB] px-4 text-[15px] font-medium text-white hover:bg-[#1D4ED8]"
          >
            Coba simulator
          </a>
        </div>
      </header>

      {/* Mobile / tablet navigation row */}
      <nav
        aria-label="Navigasi bagian"
        className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 px-6 text-[13px] text-[#3F3F46] md:px-10 lg:hidden"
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
        <Link
          href="/login"
          className="py-0.5 font-medium text-[#2563EB] transition-colors hover:text-[#1D4ED8] sm:hidden"
        >
          Masuk
        </Link>
      </nav>

      <main id="atas">
        {/* Hero: statement left, focused HITL Outbox preview right */}
        <section className="px-6 pt-10 pb-14 md:px-10 md:pt-16 md:pb-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
            <div className="lg:col-span-6">
              <h1 className="type-display settle text-[#09090B]">
                <span className="block">AI jualan dalam</span>
                <span className="block">kendali Anda.</span>
              </h1>
              <p className="type-body settle mt-6 max-w-[46ch] text-[#3F3F46]">
                Aurpact mengubah prospek masuk menjadi kesepakatan terverifikasi:
                negosiasi sadar tahap, guardrail harga di database, dan
                persetujuan owner di Outbox.
              </p>
              <div className="settle mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a
                  href="#simulator"
                  className="btn-press inline-flex h-12 items-center justify-center rounded-lg bg-[#2563EB] px-5 text-[15px] font-medium text-white hover:bg-[#1D4ED8]"
                >
                  Uji simulator guardrail
                </a>
                <Link
                  href="/login"
                  className="text-[15px] font-medium text-[#09090B] underline decoration-[#A1A1AA] underline-offset-4 transition-colors hover:decoration-[#09090B]"
                >
                  Masuk ke workspace
                </Link>
              </div>

              <dl className="settle mt-10 flex flex-wrap items-start gap-8 sm:gap-12">
                {HERO_FACTS.map((fact) => (
                  <div key={fact.label} className="flex flex-col">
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

            <div className="settle lg:col-span-6 lg:pt-2">
              <HeroOutboxFragment />
            </div>
          </div>
        </section>

        <section
          id="deskripsi"
          aria-labelledby="deskripsi-heading"
          className="grid gap-6 bg-[#101B32] px-6 py-12 text-white md:px-10 md:py-16 lg:grid-cols-2 lg:gap-12"
        >
          <h2 id="deskripsi-heading" className="type-head">Tentang Aurpact</h2>
          <p className="type-body max-w-[54ch] self-center text-[#E2E8F0]">
            Aurpact membantu tim penjualan Aurenco menyiapkan balasan untuk
            calon pelanggan. Saat pelanggan menawar, tim bisa melihat harga
            dasar, batas diskon, dan draf balasan dalam satu percakapan.
            Pemilik workspace memutuskan penawaran yang layak diteruskan.
          </p>
        </section>

        <section
          id="alur"
          aria-labelledby="alur-heading"
          className="border-b border-slate-300 bg-slate-100 px-6 py-16 md:px-10 md:py-20"
        >
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2
              id="alur-heading"
              className="type-head settle text-[#09090B] lg:col-span-6"
            >
              Empat tahap deal.
            </h2>
            <p
              className="type-body max-w-[48ch] text-[#3F3F46] lg:col-span-6 lg:col-start-7 lg:justify-self-end lg:pb-1 lg:text-right"
            >
              Setiap prospek melewati urutan yang sama. Tidak ada diskon atau
              tautan bayar yang keluar sebelum guardrail dan owner memberi
              izin.
            </p>
          </div>

          <ol className="mt-10 grid gap-px overflow-hidden rounded-xl border border-slate-300 bg-slate-300 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((step, index) => (
              <li
                key={step.name}
                className="flex flex-col bg-white p-5 md:p-6"
              >
                <h3 className="type-sub text-[#09090B]"><span className="mr-2 text-[#2563EB]">{index + 1}.</span>{step.name}</h3>
                <p className="type-body mt-2.5 text-[#3F3F46]">{step.body}</p>
                <p className="type-small mt-auto pt-3 font-medium text-[#18181B]">
                  {step.state}
                </p>
              </li>
            ))}
          </ol>

          <div className="settle mt-10 md:mt-12">
            <DealStateStrip />
          </div>
        </section>

        {/* Simulator, FAQ, cobalt workspace CTA */}
        <InteractiveSectionSync>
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
              Aurenco Internal · Single-Tenant
            </p>
            <p className="type-small mt-2 text-[#3F3F46]">
              Akses tim:{" "}
              <Link
                href="/login"
                className="font-medium text-[#2563EB] underline decoration-[#93C5FD] underline-offset-4 transition-colors hover:decoration-[#2563EB]"
              >
                Masuk
              </Link>{" "}
              ·{" "}
              <Link
                href="/signup"
                className="font-medium text-[#2563EB] underline decoration-[#93C5FD] underline-offset-4 transition-colors hover:decoration-[#2563EB]"
              >
                Daftar
              </Link>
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
            © 2026 Aurenco. Aurpact — Human-Governed AI Sales &amp; Dealing OS.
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
