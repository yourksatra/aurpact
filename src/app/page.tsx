import { AurpactMark } from "@/components/AurpactMark";
import { HeroOutboxFragment } from "@/components/HeroOutboxFragment";
import { LandingMotion } from "@/components/LandingMotion";
import { InteractiveSectionSync } from "@/components/InteractiveSectionSync";
import { ShowcaseSection } from "@/components/ShowcaseSection";
import { FaqIndex } from "@/components/FaqIndex";

const FLOW_STEPS = [
  {
    marker: "Masuk",
    title: "Prospek menemukan kanal Anda.",
    description:
      "Pesan pertama tercatat di percakapan beserta nomor, sumber, dan sinyal niat yang bisa dibaca sistem.",
    cardTitle: "Lead Baru · CV Maju",
    status: "Masuk antrean",
    bgClass: "bg-white",
    textClass: "text-[#09090B]",
    mutedClass: "text-[#3F3F46]",
  },
  {
    marker: "Kualifikasi",
    title: "Otak dealing membaca tahap.",
    description:
      "Aturan deterministik mengklasifikasi balasan lebih dulu, lalu state machine memajukan negosiasi satu langkah terukur.",
    cardTitle: "Tahap · Qualify",
    status: "Konteks terbaca",
    bgClass: "bg-[#F1F5F9]",
    textClass: "text-[#09090B]",
    mutedClass: "text-[#3F3F46]",
  },
  {
    marker: "Guardrail",
    title: "Harga dan diskon dikunci database.",
    description:
      "Setiap penawaran diskon diverifikasi terhadap harga dasar, batas minimum, dan persentase maksimal sebelum lolos ke draf.",
    cardTitle: "Cek · Growth Plan",
    status: "Diskon 15% · Lolos",
    bgClass: "bg-[#DBEAFE]",
    textClass: "text-[#09090B]",
    mutedClass: "text-[#1E3A8A]",
  },
  {
    marker: "Tutup",
    title: "Owner menyetujui kesepakatan.",
    description:
      "Draf terverifikasi menunggu approve owner di Outbox, lalu adapter kanal mengirim pesan dan link pembayaran.",
    cardTitle: "Deal Won · Rp 2.125.000",
    status: "Approved & Won",
    bgClass: "bg-[#09090B]",
    textClass: "text-white",
    mutedClass: "text-[#D4D4D8]",
    cardUiStyle: { backgroundColor: "#18181B", borderColor: "#3F3F46", color: "#FFFFFF" },
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-[100svh] bg-[#FAFAFA] text-[#09090B]">
      <LandingMotion />

      {/* Plain navigation */}
      <header className="flex items-center justify-between px-6 pt-7 md:px-10">
        <a
          href="#atas"
          className="flex items-center gap-2.5 text-[18px] font-semibold tracking-[-0.02em] text-[#09090B]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#09090B]">
            <AurpactMark variant="light" size={20} />
          </span>
          <span>Aurpact</span>
        </a>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 md:flex">
          <a
            href="#alur"
            className="text-[15px] text-[#3F3F46] transition-colors hover:text-[#09090B]"
          >
            Alur
          </a>
          <a
            href="#simulator"
            className="text-[15px] text-[#3F3F46] transition-colors hover:text-[#09090B]"
          >
            Simulator
          </a>
          <a
            href="#tampilan"
            className="text-[15px] text-[#3F3F46] transition-colors hover:text-[#09090B]"
          >
            Tampilan
          </a>
          <a
            href="#faq"
            className="text-[15px] text-[#3F3F46] transition-colors hover:text-[#09090B]"
          >
            FAQ
          </a>
        </nav>

        <a
          href="#mulai"
          className="btn-press rounded-md bg-[#09090B] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#18181B]"
        >
          Coba simulasi
        </a>
      </header>

      {/* Hero: Upper-left statement + Cobalt shaped stage */}
      <main id="atas">
        <section className="relative overflow-hidden pb-16 md:min-h-[90svh] md:pb-0">
          <div className="px-6 md:px-10">
            <div className="relative z-10 max-w-[660px] pt-14 md:pt-20">
              <h1 className="text-[clamp(3rem,5.2vw,4.75rem)] font-semibold leading-[1.0] tracking-[-0.035em] text-[#09090B]">
                AI jualan dalam
                <br />
                kendali Anda.
              </h1>
              <p className="mt-6 max-w-[42ch] text-[17px] leading-[1.5] text-[#09090B] md:text-[18px]">
                Aurpact mengubah prospek masuk menjadi kesepakatan terverifikasi: negosiasi sadar tahap, guardrail harga di database, dan persetujuan owner di Outbox.
              </p>
              <a
                href="#simulator"
                className="btn-press mt-7 inline-flex items-center rounded-md bg-[#09090B] px-5 py-3 text-[15px] font-medium text-white hover:bg-[#18181B]"
              >
                Uji simulator
              </a>
            </div>
          </div>

          {/* Flat Cobalt stage bleeding off right & bottom edges */}
          <div className="mt-12 md:absolute md:bottom-0 md:right-0 md:top-[42%] md:mt-0 md:w-[66%]">
            <div className="hero-stage-cut flex min-h-[440px] items-start justify-start bg-[#2563EB] pb-16 pl-6 pr-6 pt-14 md:min-h-full md:pl-14 md:pr-10 md:pt-14">
              <div className="shutter-frame w-full max-w-[620px] rounded-xl">
                <HeroOutboxFragment />
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: how-it-works — Four flat fields, same card advancing */}
        <section id="alur" aria-labelledby="alur-heading" className="bg-[#FAFAFA]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((step, i) => (
              <article
                key={step.marker}
                data-reveal=""
                className={`card-lift relative flex min-h-[50svh] flex-col justify-between px-6 py-10 md:px-10 lg:min-h-[82svh] lg:px-8 lg:py-12 xl:px-10 ${step.bgClass}`}
              >
                <div className="max-w-[260px]">
                  {i === 0 && (
                    <h2
                      id="alur-heading"
                      className={`mb-5 text-[22px] font-semibold leading-tight tracking-[-0.02em] ${step.textClass}`}
                    >
                      Empat tahap deal
                    </h2>
                  )}
                  <p
                    className={`text-[22px] font-semibold leading-[1.2] tracking-[-0.02em] ${step.textClass}`}
                  >
                    <span className="block">{step.marker}.</span>
                    {step.title}
                  </p>
                </div>

                <div className="mt-10 lg:mt-0">
                  <div
                    data-ui={`flow-card-${i}`}
                    {...("cardUiStyle" in step ? { style: step.cardUiStyle } : {})}
                    className="w-full max-w-[260px] p-4"
                  >
                    <p
                      className="text-[14px] font-medium"
                      style={{ color: i === 3 ? "#A1A1AA" : "#52525B" }}
                    >
                      {step.status}
                    </p>
                    <p
                      className="mt-1 text-[17px] font-semibold"
                      style={{ color: i === 3 ? "#FFFFFF" : "#09090B" }}
                    >
                      {step.cardTitle}
                    </p>
                  </div>
                </div>

                <p
                  className={`mt-6 max-w-[32ch] text-[17px] leading-[1.5] ${step.mutedClass}`}
                >
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Simulator -> Dark Showcase -> FAQ -> Cobalt Workspace CTA */}
        <InteractiveSectionSync>
          <ShowcaseSection />
          <FaqIndex />
        </InteractiveSectionSync>
      </main>

      {/* Footer of tiles */}
      <footer aria-label="Footer Aurpact" className="bg-[#FAFAFA] px-6 py-4 md:px-10 md:py-6">
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
            <div
              data-reveal=""
              className="rounded-lg bg-[#F1F5F9] p-6 md:col-span-4 md:flex md:min-h-[210px] md:flex-col md:justify-between"
            >
              <p className="max-w-[28ch] text-[22px] font-medium leading-snug text-[#09090B]">
                Pacta by Auren. Perjanjian antara tim penjualan manusia dan agen AI yang terukur.
              </p>
              <p className="mt-6 text-[14px] text-[#52525B]">
                Clean-Room TypeScript · Phase 0 menuju Phase 4
              </p>
            </div>

            <div data-reveal="" className="rounded-lg bg-white p-6 md:col-span-3">
              <p className="text-[14px] font-medium text-[#52525B]">Navigasi</p>
              <ul className="mt-4 space-y-2.5 text-[17px] text-[#09090B]">
                <li>
                  <a href="#alur" className="hover:text-[#2563EB]">
                    Alur empat tahap
                  </a>
                </li>
                <li>
                  <a href="#simulator" className="hover:text-[#2563EB]">
                    Simulator guardrail
                  </a>
                </li>
                <li>
                  <a href="#tampilan" className="hover:text-[#2563EB]">
                    Tampilan operasional
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[#2563EB]">
                    Pertanyaan umum
                  </a>
                </li>
              </ul>
            </div>

            <div data-reveal="" className="rounded-lg bg-white p-6 md:col-span-2">
              <p className="text-[14px] font-medium text-[#52525B]">Operasional</p>
              <p className="mt-4 text-[17px] font-medium text-[#09090B]">
                Aurenco Internal
              </p>
              <p className="mt-1 text-[15px] text-[#3F3F46]">
                Multi-tenant SaaS
              </p>
            </div>

            <div
              data-reveal=""
              className="flex flex-col justify-between rounded-lg bg-[#09090B] p-6 text-white md:col-span-3"
            >
              <p className="text-[14px] text-[#A1A1AA]">Repo Pengembangan</p>
              <a
                href="https://github.com/yourksatra/aurpact"
                target="_blank"
                rel="noreferrer"
                className="mt-4 break-words text-[17px] font-medium text-white hover:text-[#60A5FA]"
              >
                github.com/yourksatra/aurpact
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
            <div
              data-reveal=""
              className="flex min-h-[160px] items-center justify-center rounded-lg bg-[#09090B] px-6 py-10 md:col-span-8 md:min-h-[220px]"
            >
              <span className="text-[clamp(2.5rem,8vw,6.5rem)] font-semibold leading-none tracking-[-0.04em] text-white">
                Aurpact
              </span>
            </div>

            <a
              data-reveal=""
              href="#mulai"
              className="btn-press flex min-h-[160px] flex-col justify-between rounded-lg bg-[#2563EB] p-6 text-white md:col-span-4 md:min-h-[220px]"
            >
              <span className="max-w-[14ch] text-[24px] font-semibold leading-tight tracking-[-0.02em]">
                Mulai kontrol deal
              </span>
              <span className="flex justify-end">
                <svg
                  width="44"
                  height="44"
                  viewBox="0 0 44 44"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M10 34L34 10M34 10H16M34 10V28"
                    stroke="#FFFFFF"
                    strokeWidth="4"
                    strokeLinecap="square"
                  />
                </svg>
              </span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
