import Link from "next/link";
import { AurpactMark } from "@/components/AurpactMark";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-svh bg-[linear-gradient(135deg,#5C636A_0%,#4F565E_100%)] p-2.5 sm:p-3.5">
      <div className="flex min-h-[calc(100svh-20px)] flex-col overflow-hidden rounded-[28px] bg-[#DDE3E8] shadow-[0_20px_50px_rgba(15,20,25,0.2)] sm:min-h-[calc(100svh-28px)]">
        <header className="bg-[#2E343B] text-white">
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
              <span className="hidden rounded-full bg-[#363D45] px-3 py-1 text-[12px] font-medium text-[#CBD5E1] md:inline-flex">
                Portal workspace
              </span>
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-full px-4 text-[13.5px] font-medium text-[#CBD5E1] transition-colors hover:bg-[#363D45] hover:text-white"
              >
                Masuk
              </Link>
              <Link
                href="/dash"
                className="inline-flex h-10 items-center rounded-full bg-[#F8F000] px-4 text-[13.5px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200]"
              >
                Dashboard
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-8 sm:px-8 sm:py-12">
          {children}
        </main>

        <footer className="border-t border-[#C8D0D8] bg-[#D2DAE0]/60">
          <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-[13px] text-[#525A62] sm:px-8">
            <span>© 2026 Aurenco · Aurpact</span>
            <Link
              href="/"
              className="font-medium text-[#1F242A] underline decoration-[#94A3B8] underline-offset-4 hover:decoration-[#1F242A]"
            >
              Kembali ke beranda
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
