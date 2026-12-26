const inquiry = "Halo Aurenco, saya ingin membahas katalog, kebutuhan, dan harga layanan Aurpact untuk tim penjualan saya.";

export function WorkspaceCta() {
  const whatsapp = `https://wa.me/6281930383099?text=${encodeURIComponent(inquiry)}`;

  return (
    <section id="mulai" aria-labelledby="mulai-heading" className="mx-3 my-4 rounded-[28px] bg-[#F8F000] px-6 py-16 text-[#1F242A] sm:mx-6 md:mx-10 md:px-10 md:py-20">
      <div className="grid items-end gap-8 lg:grid-cols-2 lg:gap-12">
        <h2 id="mulai-heading" className="type-cta max-w-[18ch] text-[#1F242A]">
          Mari bahas penawaran pertama tim Anda.
        </h2>
        <div>
          <p className="type-body max-w-[46ch] text-[#1F242A]/80">
            Bawa satu contoh produk dan percakapan pelanggan Anda. Diskusikan kebutuhan tim dan harga layanan Aurpact dengan Aurenco lewat WhatsApp.
          </p>
          <a href={whatsapp} className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#1F242A] px-6 font-semibold text-white transition-colors hover:bg-[#2E343B]">
            Minta penawaran via WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
