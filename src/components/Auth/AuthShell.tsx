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
    <div className="flex min-h-[100svh] items-center justify-center bg-[linear-gradient(135deg,#5C636A_0%,#4F565E_100%)] p-0 sm:p-6 lg:p-8">
      <div className="grid min-h-[100svh] w-full max-w-[1080px] overflow-hidden bg-white shadow-[0_28px_80px_rgba(15,20,25,0.28)] sm:min-h-0 sm:rounded-[28px] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        <div className="flex flex-col bg-white px-6 py-6 sm:px-10 sm:py-9 lg:px-12">
          <header className="flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5 text-[#1F242A]">
              <AurpactMark size={38} alt="" className="rounded-[14px]" />
              <span className="flex flex-col leading-none">
                <span className="text-[17px] font-semibold tracking-[-0.02em]">
                  Aurpact
                </span>
                <span className="mt-1 text-[12px] text-[#525A62]">
                  Pacta by Auren
                </span>
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-10 items-center rounded-full bg-[#DDE3E8] px-3.5 text-[12px] font-semibold text-[#1F242A] transition-colors hover:bg-[#D2DAE0]"
            >
              Kembali ke beranda
            </Link>
          </header>

          <main className="flex flex-1 items-center justify-center py-10 sm:py-12">
            <div className="w-full max-w-[400px]">{children}</div>
          </main>

          <footer className="text-[12px] text-[#525A62]">
            © 2026 Aurenco · Aurpact · Operasional internal
          </footer>
        </div>

        <aside className="relative hidden overflow-hidden bg-[#2E343B] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(70% 45% at 100% 0%, rgba(248,240,0,0.16) 0%, transparent 68%), radial-gradient(55% 42% at 0% 100%, rgba(221,227,232,0.12) 0%, transparent 70%)",
            }}
          />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F8F000] px-3.5 py-1.5 text-[12px] font-semibold text-[#1F242A]">
              Human-Governed AI Sales OS
            </div>
            <h2 className="mt-8 max-w-[13ch] text-[clamp(2.25rem,3.4vw,3.2rem)] leading-[1.02] font-semibold tracking-[-0.035em]">
              AI jualan dalam kendali Anda.
            </h2>
            <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-[#CBD5E1]">
              Negosiasi sadar tahap, guardrail harga terkunci di PostgreSQL, dan
              persetujuan owner sebelum apa pun terkirim ke prospek.
            </p>
          </div>

          <ul className="relative mt-10 space-y-4">
            {POINTS.map((point) => (
              <li
                key={point.title}
                className="flex gap-3.5 rounded-[18px] bg-[#363D45] p-3.5"
              >
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DDE3E8] text-[#1F242A]">
                  <point.icon size={17} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[14px] font-semibold text-white">
                    {point.title}
                  </span>
                  <span className="mt-1 block max-w-[44ch] text-[12.5px] leading-relaxed text-[#CBD5E1]">
                    {point.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <p className="relative mt-8 text-[12px] text-[#CBD5E1]">
            Single-tenant workspace · Aurenco Internal
          </p>
        </aside>
      </div>
    </div>
  );
}
