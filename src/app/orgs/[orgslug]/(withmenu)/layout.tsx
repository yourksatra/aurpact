import Link from "next/link";
import { AurpactMark } from "@/components/AurpactMark";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-[#FAFAFA]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-4 px-6">
          <Link href="/" className="flex items-center gap-2.5 text-[#09090B]">
            <AurpactMark size={32} alt="" />
            <span className="flex flex-col leading-none">
              <span className="text-[16px] font-semibold tracking-[-0.02em]">Aurpact</span>
              <span className="mt-1 text-[12px] text-[#52525B]">Pacta by Auren</span>
            </span>
          </Link>
          <nav aria-label="Navigasi portal" className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-[13px] text-[#52525B] md:inline">
              Portal workspace
            </span>
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-lg px-3 text-[14px] font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
            >
              Masuk
            </Link>
            <Link
              href="/dash"
              className="inline-flex h-9 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
            >
              Dashboard
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-6 py-10 sm:py-14">
        {children}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-3 px-6 py-6 text-[13px] text-[#52525B]">
          <span>© 2026 Aurenco · Aurpact Phase 1</span>
          <Link href="/" className="underline decoration-[#CBD5E1] underline-offset-4 hover:text-[#09090B]">
            Kembali ke beranda
          </Link>
        </div>
      </footer>
    </div>
  );
}
