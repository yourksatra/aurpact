export function HeroOutboxFragment() {
  return (
    <aside aria-label="Pesan pelanggan" className="rounded-[22px] bg-white p-5 shadow-[0_1px_0_rgba(15,20,25,0.05)] md:p-8">
      <p className="text-sm font-semibold text-[#1F242A]">Budi Pratama · JATA Studio</p>
      <blockquote className="my-5 max-w-md rounded-[18px] rounded-tl-none bg-[#DDE3E8] p-5 text-[18px] leading-relaxed text-[#1F242A]">
        Pagi, kami tertarik ambil Growth Plan untuk tim. Kalau ada diskon 20%, saya bisa ajukan hari ini.
      </blockquote>
      <div className="flex flex-wrap justify-between gap-2 border-t border-[#C8D0D8] pt-4 text-sm text-[#525A62]">
        <span>Produk contoh · Growth Plan</span>
        <strong className="tabular-nums text-[#1F242A]">Rp 2.500.000</strong>
      </div>
    </aside>
  );
}
