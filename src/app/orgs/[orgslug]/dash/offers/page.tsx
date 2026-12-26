"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { ExternalLink, FileText, Plus } from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from "@/components/ui";
import {
  apiError,
  dashBasePath,
  formatCurrency,
  formatDate,
} from "@/lib/utils";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  basePrice: number;
  minPrice: number;
  maxDiscountPct: number;
  currency: string;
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

export default function OffersPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  const base = dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const canEdit = Boolean(membership && membership.role !== "viewer");

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [leadName, setLeadName] = useState("");
  const [discount, setDiscount] = useState(0);
  const [createPaymentLink, setCreatePaymentLink] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(null);

    (async () => {
      try {
        const [productsRes, offersRes] = await Promise.all([
          apiFetch(`/api/orgs/${orgslug}/products`, {
            signal: controller.signal,
          }),
          apiFetch(`/api/orgs/${orgslug}/offers`, {
            signal: controller.signal,
          }),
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
        const activeProducts = (productData.products ?? []).filter((p) => p.active);
        setProducts(activeProducts);
        setOffers(offerData.offers ?? []);
        setProductId((current) =>
          activeProducts.some((p) => p.id === current)
            ? current
            : (activeProducts[0]?.id ?? "")
        );
      } catch (err) {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat penawaran.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [orgslug, reload]);

  const selectedProduct = products.find((p) => p.id === productId) ?? null;
  const previewPrice = selectedProduct
    ? Math.round(selectedProduct.basePrice * (1 - discount / 100))
    : 0;
  const overDiscount = selectedProduct
    ? discount > selectedProduct.maxDiscountPct
    : false;
  const underFloor = selectedProduct
    ? previewPrice < selectedProduct.minPrice
    : false;
  const offerInvalid = !selectedProduct || overDiscount || underFloor;

  function openCreate() {
    setProductId((current) =>
      products.some((p) => p.id === current) ? current : (products[0]?.id ?? "")
    );
    setLeadName("");
    setDiscount(0);
    setCreatePaymentLink(false);
    setOfferError(null);
    setModalOpen(true);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (saving || !canEdit || !selectedProduct || offerInvalid) return;
    setOfferError(null);
    setSaving(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/offers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          leadName: leadName.trim() || "Prospek",
          requestedDiscountPct: discount,
          createPaymentLink,
        }),
      });
      if (!res.ok) {
        setOfferError(await apiError(res, "Gagal membuat penawaran."));
        return;
      }
      setModalOpen(false);
      const refreshed = await apiFetch(`/api/orgs/${orgslug}/offers`);
      if (refreshed.ok) {
        const data = (await refreshed.json()) as { offers: OfferRow[] };
        setOffers(data.offers ?? []);
      } else {
        setReload((n) => n + 1);
      }
    } catch {
      setOfferError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Penawaran"
        description="Setiap DealOffer tervalidasi terhadap harga dasar, harga lantai, dan batas diskon produk sebelum disimpan. Link pembayaran memakai MockPaymentAdapter di Phase 1."
        actions={
          canEdit ? (
            <Button onClick={openCreate} disabled={products.length === 0}>
              <Plus size={16} aria-hidden="true" />
              Buat penawaran
            </Button>
          ) : null
        }
      />

      {!canEdit ? (
        <Alert tone="info" className="mt-6">
          Peran Viewer hanya dapat melihat daftar penawaran.
        </Alert>
      ) : null}

      {canEdit && !loading && products.length === 0 && !loadError ? (
        <Alert tone="info" className="mt-6">
          Belum ada produk aktif.{" "}
          <Link
            href={`${base}/products`}
            className="font-medium underline underline-offset-2"
          >
            Tambahkan produk terlebih dahulu
          </Link>{" "}
          agar penawaran bisa dibuat.
        </Alert>
      ) : null}

      {loadError ? (
        <Alert className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="secondary" onClick={() => setReload((n) => n + 1)}>
              Coba lagi
            </Button>
          </div>
        </Alert>
      ) : null}

      {loading ? (
        <div className="mt-10">
          <Spinner label="Memuat penawaran…" />
        </div>
      ) : !loadError && offers.length === 0 ? (
        <div className="mt-7">
          <EmptyState
            icon={<FileText size={18} aria-hidden="true" />}
            title="Belum ada penawaran"
            description="Buat DealOffer terkunci guardrail untuk prospek, atau jalankan simulator dengan opsi simpan ke database."
            action={
              canEdit && products.length > 0 ? (
                <Button onClick={openCreate}>
                  <Plus size={16} aria-hidden="true" />
                  Buat penawaran pertama
                </Button>
              ) : null
            }
          />
        </div>
      ) : !loadError ? (
        <Card className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-[14px]">
              <thead className="border-b border-[#E2E8F0] bg-[#FAFAFA] text-[12px] font-medium tracking-[0.04em] text-[#71717A] uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Produk</th>
                  <th className="px-5 py-3 font-medium">Lead</th>
                  <th className="px-5 py-3 text-right font-medium">Harga penawaran</th>
                  <th className="px-5 py-3 text-right font-medium">Diskon</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Link bayar</th>
                  <th className="px-5 py-3 font-medium">Dibuat</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((offer) => (
                  <tr key={offer.id} className="border-b border-[#F1F5F9] last:border-0">
                    <td className="px-5 py-3.5 font-medium text-[#09090B]">
                      {offer.product.name}
                    </td>
                    <td className="px-5 py-3.5 text-[#3F3F46]">{offer.lead.name}</td>
                    <td className="tabular-nums px-5 py-3.5 text-right font-medium text-[#09090B]">
                      {formatCurrency(offer.offeredPrice, offer.product.currency)}
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-right text-[#3F3F46]">
                      {offer.discountPct}%
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={offerTone(offer.status)}>{offer.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      {offer.paymentUrl ? (
                        <a
                          href={offer.paymentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-4 hover:decoration-[#2563EB]"
                        >
                          Buka link
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-[13px] text-[#71717A]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-[13px] text-[#52525B]">
                      {formatDate(offer.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title="Buat penawaran"
        description="Penawaran dengan diskon di atas guardrail produk akan ditolak backend."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="offer-form"
              disabled={saving || offerInvalid}
            >
              {saving ? "Menyimpan…" : "Buat penawaran"}
            </Button>
          </>
        }
      >
        <form id="offer-form" onSubmit={handleCreate} className="space-y-4">
          {offerError ? <Alert>{offerError}</Alert> : null}

          <Field label="Produk" htmlFor="offer-product">
            <Select
              id="offer-product"
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setDiscount(0);
              }}
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {formatCurrency(product.basePrice, product.currency)}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Nama lead"
            htmlFor="offer-lead"
            hint="Lead baru dibuat otomatis dengan kontak mock."
          >
            <Input
              id="offer-lead"
              value={leadName}
              maxLength={200}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="Budi Pratama"
            />
          </Field>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="offer-discount"
                className="text-[13px] font-medium text-[#3F3F46]"
              >
                Diskon
              </label>
              <span className="tabular-nums text-[16px] font-semibold text-[#2563EB]">
                {discount}%
              </span>
            </div>
            <input
              id="offer-discount"
              type="range"
              min={0}
              max={30}
              step={1}
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#2563EB]"
            />
            <div className="tabular-nums mt-1 flex justify-between text-[12px] text-[#52525B]">
              <span>0%</span>
              <span>15%</span>
              <span>30%</span>
            </div>
          </div>

          {selectedProduct ? (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] p-3.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#52525B]">Harga setelah diskon</span>
                <span className="tabular-nums text-[15px] font-semibold text-[#09090B]">
                  {formatCurrency(previewPrice, selectedProduct.currency)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[#52525B]">Harga lantai</span>
                <span className="tabular-nums font-medium text-[#3F3F46]">
                  {formatCurrency(selectedProduct.minPrice, selectedProduct.currency)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[#52525B]">Batas diskon produk</span>
                <span className="tabular-nums font-medium text-[#3F3F46]">
                  {selectedProduct.maxDiscountPct}%
                </span>
              </div>
            </div>
          ) : null}

          {overDiscount && selectedProduct ? (
            <Alert tone="warning">
              Diskon {discount}% melebihi batas produk {selectedProduct.maxDiscountPct}%.
              Turunkan diskon atau ubah guardrail produk terlebih dahulu.
            </Alert>
          ) : underFloor && selectedProduct ? (
            <Alert tone="warning">
              Harga setelah diskon berada di bawah harga lantai{" "}
              {formatCurrency(selectedProduct.minPrice, selectedProduct.currency)}.
            </Alert>
          ) : null}

          <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#3F3F46]">
            <input
              type="checkbox"
              checked={createPaymentLink}
              onChange={(e) => setCreatePaymentLink(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#2563EB]"
            />
            <span>
              Buat link pembayaran mock
              <span className="mt-0.5 block text-[12px] text-[#52525B]">
                Menghasilkan URL checkout lokal lewat MockPaymentAdapter.
              </span>
            </span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
