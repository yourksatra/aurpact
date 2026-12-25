const FACTS = [
  { label: "Stack", value: "Next.js 16 · TypeScript" },
  { label: "Data", value: "Prisma · PostgreSQL" },
  { label: "Integrasi", value: "Channel & Payment adapter" },
  { label: "Status", value: "Phase 0 · internal Aurenco" },
] as const;

export function ShowcaseSection() {
  return (
    <section
      id="fondasi"
      aria-labelledby="fondasi-heading"
      className="bg-[#09090B] px-6 py-16 text-white md:px-10 md:py-24"
    >
      <div className="grid gap-6 md:grid-cols-12 md:items-end">
        <h2
          id="fondasi-heading"
          data-reveal=""
          className="type-head md:col-span-5"
        >
          Fondasi merek
          <br />
          &amp; arsitektur.
        </h2>
        <p
          data-reveal=""
          className="type-body max-w-[54ch] text-[#D4D4D8] md:col-span-6 md:col-start-7"
        >
          Palet resmi dan lockup Pacta by Auren lahir dari satu sistem warna
          Obsidian–Cobalt. Di belakangnya, Aurpact berjalan di satu stack
          TypeScript dengan adapter kanal dan pembayaran yang bisa ditukar.
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start">
        <figure data-reveal="" className="lg:col-span-7">
          <img
            src="/brand/color-plate-1408.jpg"
            alt="Pelat warna resmi Aurpact: Obsidian, Cobalt, Blue, Emerald, Amber, Rose, dan skala netral Zinc serta Slate"
            width={1408}
            height={1056}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full rounded-xl bg-[#18181B] object-cover"
          />
          <figcaption className="type-small mt-3 max-w-[62ch] text-[#D4D4D8]">
            Pelat warna resmi: Obsidian #09090B, Cobalt #2563EB, Blue
            #3B82F6, Emerald #10B981, Amber #F59E0B, Rose #EF4444.
          </figcaption>
        </figure>

        <div data-reveal="" className="lg:col-span-5">
          <div className="grid grid-cols-2 gap-4 sm:gap-5">
            <figure>
              <img
                src="/brand/lockup-accent-720.jpg"
                alt="Lockup Aurpact Pacta by Auren dengan ikon Cobalt di atas latar gelap"
                width={720}
                height={720}
                loading="lazy"
                decoding="async"
                className="block aspect-square h-auto w-full rounded-xl object-cover"
              />
              <figcaption className="type-micro mt-2.5 text-[#A1A1AA]">
                Lockup Cobalt · kanal digital
              </figcaption>
            </figure>

            <figure>
              <img
                src="/brand/lockup-obsidian-720.jpg"
                alt="Lockup Aurpact Pacta by Auren versi Obsidian untuk mode gelap"
                width={720}
                height={720}
                loading="lazy"
                decoding="async"
                className="block aspect-square h-auto w-full rounded-xl object-cover"
              />
              <figcaption className="type-micro mt-2.5 text-[#A1A1AA]">
                Lockup Obsidian · mode gelap
              </figcaption>
            </figure>
          </div>

          <dl className="mt-8 space-y-5">
            {FACTS.map((fact) => (
              <div key={fact.label}>
                <dt className="type-micro text-[#A1A1AA]">{fact.label}</dt>
                <dd className="type-body mt-0.5 font-medium text-white">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
