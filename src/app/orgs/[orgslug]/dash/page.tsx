"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  ArrowRight,
  FileText,
  MessageSquare,
  Package,
  ShieldCheck,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Badge, Button, Card, PageHeader, Spinner } from "@/components/ui";
import { apiError, dashBasePath, formatCurrency, formatDate } from "@/lib/utils";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  basePrice: number;
  currency: string;
  maxDiscountPct: number;
  active: boolean;
}

interface OfferRow {
  id: string;
  offeredPrice: number;
  discountPct: number;
  paymentUrl: string | null;
  status: string;
  createdAt: string;
  product: { name: string; currency: string };
  lead: { name: string };
}

function offerTone(status: string): "neutral" | "info" | "success" | "warning" | "danger" {
  if (status === "paid") return "success";
  if (status === "approved") return "info";
  if (status === "expired") return "neutral";
  if (status === "pending") return "warning";
  return "neutral";
}

export default function DashOverviewPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  const base = dashBasePath(pathname, orgslug);
  const { session } = useAuth();

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const [productsRes, offersRes] = await Promise.all([
          apiFetch(`/api/orgs/${orgslug}/products`, { signal: controller.signal }),
          apiFetch(`/api/orgs/${orgslug}/offers`, { signal: controller.signal }),
        ]);
        if (!productsRes.ok) {
          throw new Error(await apiError(productsRes, "Gagal memuat produk."));
        }
        if (!offersRes.ok) {
          throw new Error(await apiError(offersRes, "Gagal memuat penawaran."));
        }
        const productData = (await productsRes.json()) as { products: ProductRow[] };
        const offerData = (await offersRes.json()) as { offers: OfferRow[] };
        if (!active) return;
        setProducts(productData.products ?? []);
        setOffers(offerData.offers ?? []);
      } catch (err) {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setError(err instanceof Error ? err.message : "Gagal memuat ringkasan.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [orgslug, reload]);

  const workspace =
    session?.workspaces.find((w) => w.slug === orgslug) ?? session?.currentWorkspace;
  const activeProducts = products.filter((p) => p.active);
  const maxDiscount = activeProducts.reduce(
    (max, p) => Math.max(max, p.maxDiscountPct),
    0
  );
  const withPayment = offers.filter((o) => o.paymentUrl).length;
  const recentOffers = offers.slice(0, 5);

  return (
    <div>
      <PageHeader
        title="Ringkasan workspace"
        description={`Katalog, penawaran, dan kesiapan guardrail ${workspace?.name ?? "workspace"} dalam satu layar.`}
        actions={
          <Link
            href={`${base}/simulator`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
          >
            <MessageSquare size={16} aria-hidden="true" />
            Buka simulator
          </Link>
        }
      />

      {error ? (
        <Alert className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => setReload((n) => n + 1)}>
              Coba lagi
            </Button>
          </div>
        </Alert>
      ) : null}

      {loading ? (
        <div className="mt-10">
          <Spinner label="Memuat ringkasan…" />
        </div>
      ) : !error ? (
        <>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-[13px] font-medium text-[#52525B]">Produk aktif</p>
              <p className="tabular mt-2 text-[30px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
                {activeProducts.length}
              </p>
              <p className="mt-2 text-[13px] text-[#52525B]">
                dari {products.length} SKU terdaftar
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-[13px] font-medium text-[#52525B]">Penawaran dibuat</p>
              <p className="tabular mt-2 text-[30px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
                {offers.length}
              </p>
              <p className="mt-2 text-[13px] text-[#52525B]">
                {withPayment} dengan link pembayaran
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-[13px] font-medium text-[#52525B]">Diskon maksimum</p>
              <p className="tabular mt-2 text-[30px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
                {maxDiscount}%
              </p>
              <p className="mt-2 text-[13px] text-[#52525B]">
                batas tertinggi produk aktif
              </p>
            </Card>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Link
              href={`${base}/products`}
              className="group rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#BFDBFE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Package size={17} aria-hidden="true" />
                </span>
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                  className="text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563EB]"
                />
              </div>
              <p className="mt-3.5 text-[15px] font-semibold text-[#09090B]">
                Kelola produk
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#52525B]">
                SKU, harga dasar, harga lantai, batas diskon, dan fakta
                terverifikasi.
              </p>
            </Link>

            <Link
              href={`${base}/simulator`}
              className="group rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#BFDBFE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <MessageSquare size={17} aria-hidden="true" />
                </span>
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                  className="text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563EB]"
                />
              </div>
              <p className="mt-3.5 text-[15px] font-semibold text-[#09090B]">
                Simulator dealing
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#52525B]">
                Uji pesan prospek terhadap produk DB, guardrail, dan auditor
                fakta.
              </p>
            </Link>

            <Link
              href={`${base}/offers`}
              className="group rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#BFDBFE] hover:bg-[#F8FAFF]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <FileText size={17} aria-hidden="true" />
                </span>
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                  className="text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563EB]"
                />
              </div>
              <p className="mt-3.5 text-[15px] font-semibold text-[#09090B]">
                Buat penawaran
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#52525B]">
                DealOffer tervalidasi guardrail dengan opsi link pembayaran
                mock.
              </p>
            </Link>
          </div>

          <Card className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
              <h2 className="text-[16px] font-semibold text-[#09090B]">
                Penawaran terbaru
              </h2>
              <Link
                href={`${base}/offers`}
                className="text-[13px] font-medium text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-4 hover:decoration-[#2563EB]"
              >
                Lihat semua
              </Link>
            </div>

            {recentOffers.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-[14px] font-medium text-[#09090B]">
                  Belum ada penawaran
                </p>
                <p className="mt-1 text-[13px] text-[#52525B]">
                  Buat penawaran pertama atau jalankan simulator dengan opsi
                  simpan ke database.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F1F5F9]">
                {recentOffers.map((offer) => (
                  <li
                    key={offer.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium text-[#09090B]">
                        {offer.product.name}
                        <span className="font-normal text-[#52525B]">
                          {" "}· {offer.lead.name}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#52525B]">
                        {formatDate(offer.createdAt)} · diskon {offer.discountPct}%
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="tabular text-[14px] font-semibold text-[#09090B]">
                        {formatCurrency(offer.offeredPrice, offer.product.currency)}
                      </span>
                      <Badge tone={offerTone(offer.status)}>{offer.status}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3.5">
            <ShieldCheck
              size={18}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[#2563EB]"
            />
            <p className="text-[13px] leading-relaxed text-[#1E3A8A]">
              Guardrail aktif di backend: setiap penawaran diverifikasi terhadap
              harga dasar, harga lantai, dan batas diskon produk di PostgreSQL
              sebelum DealOffer disimpan.
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}
