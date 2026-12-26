import Link from "next/link";

export default function OutboxPage() {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[30px]">
              Approval Outbox
            </h1>
            <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[12px] font-medium text-[#B45309]">
              Phase 2
            </span>
          </div>
          <p className="mt-1.5 max-w-[64ch] text-[15px] leading-relaxed text-[#52525B]">
            Antrean draf AI yang menunggu persetujuan owner sebelum dikirim ke
            prospek.
          </p>
        </div>
      </div>

      <div className="mt-7 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-10">
        <p className="text-[16px] font-semibold text-[#09090B]">
          Belum ada antrean aktif di Phase 1
        </p>
        <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-[#52525B]">
          Draf yang disimpan dari simulator sudah tercatat di database lengkap
          dengan status auditor. Halaman review Approve / Edit / Reject dan diff
          <span className="font-medium text-[#3F3F46]"> aiBody</span> vs
          <span className="font-medium text-[#3F3F46]"> body</span> dijadwalkan
          di Phase 2.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/dash/simulator"
            className="inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
          >
            Buka simulator
          </Link>
          <Link
            href="/dash/offers"
            className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-[14px] font-medium text-[#09090B] transition-colors hover:bg-[#F4F4F5]"
          >
            Lihat penawaran
          </Link>
        </div>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          {
            title: "Approve / Edit / Reject",
            body: "Owner meninjau draf, menyunting isi, lalu menyetujui atau menolak pengiriman.",
          },
          {
            title: "Diff aiBody vs body",
            body: "Perubahan manual owner terhadap draf AI tercatat untuk audit.",
          },
          {
            title: "Audit trail",
            body: "Catatan Fact & Price Auditor ikut tampil di samping setiap draf.",
          },
        ].map((item) => (
          <li
            key={item.title}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <p className="text-[14px] font-semibold text-[#09090B]">{item.title}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525B]">
              {item.body}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
