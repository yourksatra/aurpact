import Link from "next/link";

const PIPELINE = [
  "new",
  "contacted",
  "qualifying",
  "negotiating",
  "proposal_sent",
  "payment_pending",
  "won",
  "lost",
] as const;

export default function LeadsPage() {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[30px]">
              Leads &amp; Pipeline
            </h1>
            <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[12px] font-medium text-[#B45309]">
              Phase 2
            </span>
          </div>
          <p className="mt-1.5 max-w-[64ch] text-[15px] leading-relaxed text-[#52525B]">
            Papan pipeline dan riwayat percakapan prospek dari lead masuk sampai
            won atau lost.
          </p>
        </div>
      </div>

      <div className="mt-7 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-10">
        <p className="text-[16px] font-semibold text-[#09090B]">
          Pipeline board dijadwalkan di Phase 2
        </p>
        <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-[#52525B]">
          Simulator Phase 1 sudah membuat Lead dan ConversationMessage saat opsi
          simpan ke database dicentang. Tampilan papan pipeline dan audit trail
          percakapan menyusul di fase berikutnya.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/dash/simulator"
            className="inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
          >
            Buka simulator
          </Link>
          <Link
            href="/dash/products"
            className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-[14px] font-medium text-[#09090B] transition-colors hover:bg-[#F4F4F5]"
          >
            Kelola produk
          </Link>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-5">
        <p className="text-[13px] font-medium text-[#52525B]">
          Tahap pipeline yang disiapkan
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {PIPELINE.map((stage) => (
            <span
              key={stage}
              className="rounded-lg bg-[#F4F4F5] px-2.5 py-1 text-[13px] font-medium text-[#3F3F46]"
            >
              {stage}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
