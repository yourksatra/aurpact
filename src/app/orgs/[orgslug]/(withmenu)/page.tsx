import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { cn, formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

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
      <section className="rounded-[22px] bg-white p-5 shadow-[0_1px_0_rgba(9,9,11,0.05)] sm:p-7">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#52525B] uppercase">
          Portal workspace
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[36px]">
              {workspace.name}
            </h1>
            <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-[#52525B]">
              Katalog produk aktif beserta guardrail harga yang terkunci di database.
              Masuk ke dashboard untuk mengelola katalog, menjalankan simulator dealing,
              dan membuat penawaran.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="rounded-full bg-[#F4F4F5] px-3 py-1 font-medium text-[#09090B]">
                Slug: {workspace.slug}
              </span>
              <span className="rounded-full bg-[#F4F4F5] px-3 py-1 font-medium text-[#09090B]">
                Owner: {workspace.owner?.name ?? "—"}
              </span>
              <span className="rounded-full bg-[#F4F4F5] px-3 py-1 font-medium text-[#09090B]">
                {workspace._count.members} anggota
              </span>
              <span className="rounded-full bg-[#F4F4F5] px-3 py-1 font-medium text-[#09090B]">
                {workspace._count.leads} leads
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dash"
              className="inline-flex h-11 items-center rounded-full bg-[#2563EB] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
            >
              Masuk ke dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center rounded-full border border-[#E2E8F0] bg-white px-5 text-[14px] font-semibold text-[#09090B] transition-colors hover:bg-[#F4F4F5]"
            >
              Beranda
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="katalog-heading" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="katalog-heading"
            className="text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]"
          >
            Katalog aktif
          </h2>
          <span className="tabular-nums rounded-full bg-[#09090B] px-3.5 py-1 text-[12px] font-semibold text-[#60A5FA]">
            {workspace.products.length} produk
          </span>
        </div>

        {workspace.products.length === 0 ? (
          <div className="mt-5 rounded-[22px] border border-dashed border-[#E2E8F0] bg-white/70 px-6 py-12 text-center">
            <p className="text-[15px] font-semibold text-[#09090B]">
              Belum ada produk aktif
            </p>
            <p className="mt-1 text-[13.5px] text-[#52525B]">
              Tambahkan produk pertama dari dashboard setelah masuk.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspace.products.map((product, index) => (
              <article
                key={product.id}
                className={cn(
                  "flex flex-col rounded-[22px] p-5 transition-shadow hover:shadow-[0_10px_30px_rgba(9,9,11,0.10)]",
                  index % 2 === 1
                    ? "bg-[#F4F4F5]"
                    : "bg-white shadow-[0_1px_0_rgba(9,9,11,0.05)]"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[12px] font-bold text-white">
                    {initials(product.name)}
                  </span>
                  <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#3F3F46]">
                    {product.sku}
                  </span>
                </div>
                <h3 className="mt-3 text-[17px] font-semibold tracking-[-0.015em] text-[#09090B]">
                  {product.name}
                </h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-[#52525B]">
                  {product.description}
                </p>
                <div className="mt-4 border-t border-black/5 pt-3.5">
                  <p className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]">
                    {formatCurrency(product.basePrice, product.currency)}
                  </p>
                  <p className="tabular-nums mt-1 text-[12px] text-[#52525B]">
                    Lantai {formatCurrency(product.minPrice, product.currency)} · diskon
                    maks {product.maxDiscountPct}%
                  </p>
                  {product.verifiedFacts.length > 0 ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-semibold text-[#065F46]">
                      <ShieldCheck size={12} aria-hidden="true" />
                      {product.verifiedFacts.length} fakta terverifikasi
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
