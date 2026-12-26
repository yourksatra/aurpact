import Link from "next/link";
import { Inbox, Layers, ShieldCheck } from "lucide-react";
import { AurpactMark } from "@/components/AurpactMark";

const POINTS = [
  {
    icon: ShieldCheck,
    title: "Guardrail harga di database",
    body: "Harga dasar, harga lantai, dan batas diskon diverifikasi backend sebelum draf boleh dibuat.",
  },
  {
    icon: Inbox,
    title: "Approval Outbox (HITL)",
    body: "Setiap penawaran, tautan bayar, dan bantahan harga menunggu persetujuan owner.",
  },
  {
    icon: Layers,
    title: "Adapter channel & payment",
    body: "Logika dealing terpisah dari kanal pengiriman dan gerbang pembayaran.",
  },
] as const;

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[100svh] bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,44%)]">
      <div className="flex min-h-[100svh] flex-col px-6 py-6 sm:px-10 lg:px-14">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 text-[#09090B]">
            <AurpactMark size={36} alt="" />
            <span className="flex flex-col leading-none">
              <span className="text-[17px] font-semibold tracking-[-0.02em]">
                Aurpact
              </span>
              <span className="mt-1 text-[13px] text-[#52525B]">
                Pacta by Auren
              </span>
            </span>
          </Link>
          <Link
            href="/"
            className="text-[13px] font-medium text-[#52525B] underline decoration-[#CBD5E1] underline-offset-4 transition-colors hover:text-[#09090B] hover:decoration-[#09090B]"
          >
            Kembali ke beranda
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-10 sm:py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>

        <footer className="text-[12px] text-[#71717A]">
          © 2026 Aurenco · Aurpact Phase 1 · Operasional internal
        </footer>
      </div>

      <aside className="relative hidden overflow-hidden bg-[#09090B] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 45% at 100% 0%, rgba(37,99,235,0.35) 0%, transparent 70%), radial-gradient(50% 40% at 0% 100%, rgba(96,165,250,0.14) 0%, transparent 70%)",
          }}
        />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12px] font-medium text-[#DBEAFE]">
            Human-Governed AI Sales OS
          </div>
          <h2 className="mt-8 max-w-[13ch] text-[clamp(2.25rem,3.4vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.035em]">
            AI jualan dalam kendali Anda.
          </h2>
          <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-[#A1A1AA]">
            Negosiasi sadar tahap, guardrail harga terkunci di PostgreSQL, dan
            persetujuan owner sebelum apa pun terkirim ke prospek.
          </p>
        </div>

        <ul className="relative mt-10 space-y-5">
          {POINTS.map((point) => (
            <li key={point.title} className="flex gap-3.5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#60A5FA]">
                <point.icon size={17} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[14px] font-semibold text-white">
                  {point.title}
                </span>
                <span className="mt-1 block max-w-[46ch] text-[13px] leading-relaxed text-[#A1A1AA]">
                  {point.body}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <p className="relative text-[12px] text-[#71717A]">
          Single-tenant workspace · Aurenco Internal
        </p>
      </aside>
    </div>
  );
}
