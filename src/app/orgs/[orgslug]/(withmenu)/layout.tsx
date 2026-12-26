import Link from "next/link";
import { AurpactMark } from "@/components/AurpactMark";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-svh bg-[#F1F5F9] p-2.5 sm:p-3.5">
      <div className="flex min-h-[calc(100svh-20px)] flex-col overflow-hidden rounded-[28px] bg-[#F4F4F5] shadow-[0_20px_50px_rgba(9,9,11,0.2)] sm:min-h-[calc(100svh-28px)]">
        <header className="bg-[#09090B] text-white">
          <div className="mx-auto flex h-[68px] w-full max-w-[1120px] items-center justify-between gap-4 px-5 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5 text-white">
              <AurpactMark size={36} alt="" />
              <span className="flex flex-col leading-none">
                <span className="text-[17px] font-semibold tracking-[-0.02em]">
                  Aurpact
                </span>
                <span className="mt-1 text-[12px] text-[#CBD5E1]">
                  Pacta by Auren
                </span>
              </span>
            </Link>
            <nav aria-label="Navigasi portal" className="flex items-center gap-2">
              <span className="hidden rounded-full bg-[#18181B] px-3 py-1 text-[12px] font-medium text-[#CBD5E1] md:inline-flex">
                Portal workspace
              </span>
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-full px-4 text-[13.5px] font-medium text-[#CBD5E1] transition-colors hover:bg-[#18181B] hover:text-white"
              >
                Masuk
              </Link>
              <Link
                href="/dash"
                className="inline-flex h-10 items-center rounded-full bg-[#2563EB] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                Dashboard
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-8 sm:px-8 sm:py-12">
          {children}
        </main>

        <footer className="border-t border-[#E2E8F0] bg-[#E2E8F0]/60">
          <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-[13px] text-[#52525B] sm:px-8">
            <span>© 2026 Aurenco · Aurpact</span>
            <Link
              href="/"
              className="font-medium text-[#09090B] underline decoration-[#CBD5E1] underline-offset-4 hover:decoration-[#09090B]"
            >
              Kembali ke beranda
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
