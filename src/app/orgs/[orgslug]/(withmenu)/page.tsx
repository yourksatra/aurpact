import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WorkspacePortalPage({
  params,
}: {
  params: Promise<{ orgslug: string }>;
}) {
  const { orgslug } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug: orgslug },
    select: {
      name: true,
      slug: true,
      createdAt: true,
      owner: { select: { name: true } },
      _count: { select: { members: true, leads: true } },
      products: {
        where: { active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          sku: true,
          name: true,
          description: true,
          basePrice: true,
          minPrice: true,
          maxDiscountPct: true,
          currency: true,
          verifiedFacts: true,
        },
      },
    },
  });

  if (!workspace) notFound();

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#2563EB] uppercase">
        Portal workspace
      </p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[38px]">
            {workspace.name}
          </h1>
          <p className="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-[#3F3F46]">
            Katalog produk aktif beserta guardrail harga yang terkunci di
            database. Masuk ke dashboard untuk mengelola katalog, menjalankan
            simulator dealing, dan membuat penawaran.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#52525B]">
            <span>Slug: {workspace.slug}</span>
            <span>Owner: {workspace.owner?.name ?? "—"}</span>
            <span>{workspace._count.members} anggota</span>
            <span>{workspace._count.leads} leads</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dash"
            className="inline-flex h-11 items-center rounded-lg bg-[#2563EB] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
          >
            Masuk ke dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-lg border border-[#E2E8F0] bg-white px-5 text-[15px] font-medium text-[#09090B] transition-colors hover:bg-[#F4F4F5]"
          >
            Beranda
          </Link>
        </div>
      </div>

      <section aria-labelledby="katalog-heading" className="mt-12">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="katalog-heading"
            className="text-[22px] font-semibold tracking-[-0.02em] text-[#09090B]"
          >
            Katalog aktif
          </h2>
          <span className="text-[13px] text-[#52525B]">
            {workspace.products.length} produk
          </span>
        </div>

        {workspace.products.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-[#09090B]">
              Belum ada produk aktif
            </p>
            <p className="mt-1 text-[14px] text-[#52525B]">
              Tambahkan produk pertama dari dashboard setelah masuk.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspace.products.map((product) => (
              <article
                key={product.id}
                className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[12px] font-medium text-[#3F3F46]">
                    {product.sku}
                  </span>
                  {product.verifiedFacts.length > 0 ? (
                    <span className="text-[12px] text-[#52525B]">
                      {product.verifiedFacts.length} fakta terverifikasi
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-3 text-[18px] font-semibold tracking-[-0.015em] text-[#09090B]">
                  {product.name}
                </h3>
                <p className="mt-2 flex-1 text-[14px] leading-relaxed text-[#3F3F46]">
                  {product.description}
                </p>
                <p className="tabular mt-4 text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]">
                  {formatCurrency(product.basePrice, product.currency)}
                </p>
                <p className="mt-1 text-[13px] text-[#52525B]">
                  Harga lantai {formatCurrency(product.minPrice, product.currency)} ·
                  diskon maks {product.maxDiscountPct}%
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
