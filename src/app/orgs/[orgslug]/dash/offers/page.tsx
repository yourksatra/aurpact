"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Plus,
  RefreshCw,
  TimerOff,
  Wallet,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Spinner,
} from "@/components/ui";
import {
  apiError,
  cn,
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
  lead: { id?: string; name: string };
}

const STATUS_STYLES: Record<string, string> = {
  paid: "bg-[#D1FAE5] text-[#065F46]",
  approved: "bg-[#2563EB] text-white",
  pending: "bg-[#F1F5F9] text-[#3F3F46]",
  expired: "bg-[#FEE2E2] text-[#991B1B]",
};

const STATUS_LABELS: Record<string, string> = {
  paid: "Lunas",
  approved: "Disetujui",
  pending: "Menunggu",
  expired: "Kedaluwarsa",
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function OffersPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  const base = dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const role = membership?.role ?? "viewer";
  const canEdit = role !== "viewer";
  const canSimulate = role === "owner" || role === "admin";

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [leadName, setLeadName] = useState("");
  const [discount, setDiscount] = useState(0);
  const [createPaymentLink, setCreatePaymentLink] = useState(true);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);
    try {
      const [productsRes, offersRes] = await Promise.all([
        apiFetch(`/api/orgs/${orgslug}/products`, { signal }),
        apiFetch(`/api/orgs/${orgslug}/offers`, { signal }),
      ]);
      if (!productsRes.ok) {
        throw new Error(await apiError(productsRes, "Gagal memuat produk."));
      }
      if (!offersRes.ok) {
        throw new Error(await apiError(offersRes, "Gagal memuat penawaran."));
      }
      const productData = (await productsRes.json()) as { products: ProductRow[] };
      const offerData = (await offersRes.json()) as { offers: OfferRow[] };
      const activeProducts = (productData.products ?? []).filter((p) => p.active);
      setProducts(activeProducts);
      setOffers(offerData.offers ?? []);
      setProductId((current) =>
        activeProducts.some((p) => p.id === current)
          ? current
          : (activeProducts[0]?.id ?? "")
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setLoadError(err instanceof Error ? err.message : "Gagal memuat penawaran.");
    } finally {
      setLoading(false);
    }
  }, [orgslug]);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData, reload]);

  const counts = useMemo(() => {
    const base: Record<string, number> = { pending: 0, approved: 0, paid: 0, expired: 0 };
    for (const offer of offers) base[offer.status] = (base[offer.status] ?? 0) + 1;
    return base;
  }, [offers]);

  const paidTotal = useMemo(
    () =>
      offers
        .filter((offer) => offer.status === "paid")
        .reduce((sum, offer) => sum + offer.offeredPrice, 0),
    [offers]
  );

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
    setCreatePaymentLink(true);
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
      setNotice("Penawaran baru berhasil dibuat.");
      await loadData();
    } catch {
      setOfferError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function runOfferAction(
    offer: OfferRow,
    action: "approve" | "expire" | "regenerate_payment_link" | "simulate_payment"
  ) {
    if (acting) return;
    setActionError(null);
    setNotice(null);
    setActing(`${offer.id}:${action}`);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/offers/${offer.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        setActionError(await apiError(res, "Aksi penawaran gagal."));
        return;
      }
      const messages: Record<typeof action, string> = {
        approve: "Penawaran disetujui dan link pembayaran siap.",
        expire: "Penawaran ditandai kedaluwarsa.",
        regenerate_payment_link: "Link pembayaran berhasil dibuat ulang.",
        simulate_payment:
          "Pembayaran mock diterima. Penawaran berstatus Lunas dan lead otomatis Menang.",
      };
      setNotice(messages[action]);
      await loadData();
    } catch {
      setActionError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setActing(null);
    }
  }

  async function copyPaymentLink(offer: OfferRow) {
    if (!offer.paymentUrl) return;
    try {
      await navigator.clipboard.writeText(offer.paymentUrl);
      setNotice(`Link pembayaran ${offer.lead.name} disalin ke clipboard.`);
    } catch {
      setActionError("Browser menolak akses clipboard. Buka link untuk menyalin manual.");
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#52525B] uppercase">
            Guardrail &amp; pembayaran
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Penawaran
          </h1>
          <p className="mt-1.5 max-w-[64ch] text-[14px] leading-relaxed text-[#52525B]">
            Setiap DealOffer tervalidasi terhadap harga dasar, harga lantai, dan batas
            diskon produk. Setujui penawaran, salin link bayar, lalu uji pelunasan lewat
            simulasi webhook mock.
          </p>
        </div>
        {canEdit ? (
          <Button
            onClick={openCreate}
            disabled={products.length === 0}
            className="rounded-full bg-[#2563EB] text-white shadow-[0_1px_0_rgba(9,9,11,0.06)] hover:bg-[#1D4ED8] disabled:hover:bg-[#2563EB]"
          >
            <Plus size={16} aria-hidden="true" />
            Buat penawaran
          </Button>
        ) : null}
      </header>

      {!canEdit ? (
        <Alert
          tone="info"
          className="rounded-[16px] border-transparent bg-[#F4F4F5] text-[#09090B]"
        >
          Peran Viewer hanya dapat melihat daftar penawaran.
        </Alert>
      ) : !canSimulate ? (
        <Alert
          tone="info"
          className="rounded-[16px] border-transparent bg-[#F4F4F5] text-[#09090B]"
        >
          Aksi <strong>Simulasi Bayar</strong> hanya tersedia untuk Owner atau Admin.
          Anda tetap dapat membuat, menyetujui, dan kedaluwarsakan penawaran.
        </Alert>
      ) : null}

      {notice ? (
        <Alert
          tone="success"
          className="rounded-[16px] border-transparent bg-[#D1FAE5] text-[#065F46]"
        >
          {notice}
        </Alert>
      ) : null}
      {actionError ? <Alert className="rounded-[16px]">{actionError}</Alert> : null}

      {canEdit && !loading && products.length === 0 && !loadError ? (
        <Alert
          tone="info"
          className="rounded-[16px] border-transparent bg-[#F4F4F5] text-[#09090B]"
        >
          Belum ada produk aktif.{" "}
          <Link
            href={`${base}/products`}
            className="font-semibold underline underline-offset-4"
          >
            Tambahkan produk terlebih dahulu
          </Link>{" "}
          agar penawaran bisa dibuat.
        </Alert>
      ) : null}

      {loadError ? (
        <Alert className="rounded-[16px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button
              size="sm"
              variant="secondary"
              className="rounded-full"
              onClick={() => setReload((n) => n + 1)}
            >
              Coba lagi
            </Button>
          </div>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {(
          [
            ["Menunggu", counts.pending, "bg-[#FEF3C7]", "text-[#92400E]", "text-[#78350F]"],
            ["Disetujui", counts.approved, "bg-[#2563EB]", "text-[#DBEAFE]", "text-white"],
            ["Lunas", counts.paid, "bg-[#D1FAE5]", "text-[#065F46]", "text-[#064E3B]"],
            ["Kedaluwarsa", counts.expired, "bg-[#FEE2E2]", "text-[#991B1B]", "text-[#7F1D1D]"],
          ] as const
        ).map(([label, count, tone, labelTone, countTone]) => (
          <div key={label} className={cn("rounded-[22px] p-4", tone)}>
            <p className={cn("text-[12px] font-medium", labelTone)}>{label}</p>
            <p className={cn("tabular-nums mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.03em]", countTone)}>
              {count}
            </p>
          </div>
        ))}
      </div>

      {paidTotal > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[22px] bg-[#09090B] px-5 py-4 text-white">
          <span className="text-[13px] text-[#CBD5E1]">Total nilai penawaran lunas</span>
          <span className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-[#60A5FA]">
            {formatCurrency(paidTotal, "IDR")}
          </span>
        </div>
      ) : null}

      {loading ? (
        <div className="py-16">
          <Spinner label="Memuat penawaran…" />
        </div>
      ) : !loadError && offers.length === 0 ? (
        <EmptyState
          icon={<FileText size={18} aria-hidden="true" />}
          title="Belum ada penawaran"
          description="Buat DealOffer terkunci guardrail untuk prospek, atau jalankan simulator dengan opsi simpan ke database."
          action={
            canEdit && products.length > 0 ? (
              <Button
                onClick={openCreate}
                className="rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
              >
                <Plus size={16} aria-hidden="true" />
                Buat penawaran pertama
              </Button>
            ) : null
          }
        />
      ) : !loadError ? (
        <ul className="space-y-3">
          {offers.map((offer, index) => {
            const busyFor = (action: string) => acting === `${offer.id}:${action}`;
            const canApprove = offer.status === "pending";
            const canRegenerate = offer.status === "pending" || offer.status === "approved";
            const canExpire = offer.status === "pending" || offer.status === "approved";
            const canPay =
              offer.status === "approved" || offer.status === "paid";
            const isMist = index % 2 === 1;
            return (
              <li key={offer.id}>
                <article
                  className={cn(
                    "rounded-[22px] p-4 sm:p-5",
                    isMist ? "bg-[#F4F4F5]" : "bg-white shadow-[0_1px_0_rgba(9,9,11,0.05)]"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[13px] font-bold text-white">
                      {initials(offer.lead.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#09090B]">
                            {offer.product.name}
                          </h2>
                          <p className="mt-0.5 truncate text-[12.5px] text-[#52525B]">
                            {offer.lead.name} · dibuat {formatDate(offer.createdAt)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold",
                            STATUS_STYLES[offer.status] ?? "bg-[#F1F5F9] text-[#3F3F46]"
                          )}
                        >
                          {STATUS_LABELS[offer.status] ?? offer.status}
                        </span>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-black/5 pt-3.5 sm:grid-cols-3">
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Harga penawaran
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[15px] font-semibold text-[#09090B]">
                            {formatCurrency(offer.offeredPrice, offer.product.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Diskon
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[13px] font-medium text-[#09090B]">
                            {offer.discountPct}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Link pembayaran
                          </dt>
                          <dd className="mt-0.5">
                            {offer.paymentUrl ? (
                              <a
                                href={offer.paymentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#09090B] underline decoration-black/20 underline-offset-4 hover:decoration-[#09090B]"
                              >
                                Buka checkout
                                <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="text-[12.5px] text-[#6B7280]">Belum ada</span>
                            )}
                          </dd>
                        </div>
                      </dl>

                      {canEdit ? (
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/5 pt-3.5">
                          {canApprove ? (
                            <button
                              type="button"
                              disabled={Boolean(acting)}
                              onClick={() => void runOfferAction(offer, "approve")}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#09090B] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#18181B] disabled:opacity-50"
                            >
                              <Check size={13} aria-hidden="true" />
                              {busyFor("approve") ? "Menyetujui…" : "Approve"}
                            </button>
                          ) : null}
                          {offer.paymentUrl ? (
                            <button
                              type="button"
                              onClick={() => void copyPaymentLink(offer)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#09090B] shadow-[0_1px_0_rgba(9,9,11,0.06)] transition-colors hover:bg-[#F1F4F6]"
                            >
                              <Copy size={13} aria-hidden="true" />
                              Salin Link
                            </button>
                          ) : null}
                          {canRegenerate ? (
                            <button
                              type="button"
                              disabled={Boolean(acting)}
                              onClick={() =>
                                void runOfferAction(offer, "regenerate_payment_link")
                              }
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#09090B] shadow-[0_1px_0_rgba(9,9,11,0.06)] transition-colors hover:bg-[#F1F4F6] disabled:opacity-50"
                            >
                              <RefreshCw
                                size={13}
                                aria-hidden="true"
                                className={cn(
                                  busyFor("regenerate_payment_link") && "animate-spin"
                                )}
                              />
                              {offer.paymentUrl ? "Perbarui link" : "Buat link"}
                            </button>
                          ) : null}
                          {canSimulate && canPay ? (
                            <button
                              type="button"
                              disabled={Boolean(acting)}
                              onClick={() => void runOfferAction(offer, "simulate_payment")}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
                            >
                              <Wallet size={13} aria-hidden="true" />
                              {busyFor("simulate_payment")
                                ? "Memproses webhook…"
                                : "Simulasi Bayar (Webhook)"}
                            </button>
                          ) : null}
                          {canExpire ? (
                            <button
                              type="button"
                              disabled={Boolean(acting)}
                              onClick={() => void runOfferAction(offer, "expire")}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FEE2E2] px-3.5 text-[12px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FED7D7] disabled:opacity-50"
                            >
                              <TimerOff size={13} aria-hidden="true" />
                              {busyFor("expire") ? "Kedaluwarsa…" : "Expire"}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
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
              className="rounded-full"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="offer-form"
              className="rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:hover:bg-[#2563EB]"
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
                className="text-[13px] font-medium text-[#09090B]"
              >
                Diskon
              </label>
              <span className="tabular-nums text-[17px] font-semibold text-[#09090B]">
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
              className="accent-[#09090B] mt-2 h-2 w-full cursor-pointer"
            />
            <div className="tabular-nums mt-1 flex justify-between text-[12px] text-[#52525B]">
              <span>0%</span>
              <span>15%</span>
              <span>30%</span>
            </div>
          </div>

          {selectedProduct ? (
            <div className="rounded-[16px] bg-[#F4F6F8] p-3.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#52525B]">Harga setelah diskon</span>
                <span className="tabular-nums text-[15px] font-semibold text-[#09090B]">
                  {formatCurrency(previewPrice, selectedProduct.currency)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[#52525B]">Harga lantai</span>
                <span className="tabular-nums font-medium text-[#374151]">
                  {formatCurrency(selectedProduct.minPrice, selectedProduct.currency)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[#52525B]">Batas diskon produk</span>
                <span className="tabular-nums font-medium text-[#374151]">
                  {selectedProduct.maxDiscountPct}%
                </span>
              </div>
            </div>
          ) : null}

          {overDiscount && selectedProduct ? (
            <Alert className="rounded-[16px]">
              Diskon {discount}% melebihi batas produk {selectedProduct.maxDiscountPct}%.
              Turunkan diskon atau ubah guardrail produk terlebih dahulu.
            </Alert>
          ) : underFloor && selectedProduct ? (
            <Alert className="rounded-[16px]">
              Harga setelah diskon berada di bawah harga lantai{" "}
              {formatCurrency(selectedProduct.minPrice, selectedProduct.currency)}.
            </Alert>
          ) : null}

          <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#374151]">
            <input
              type="checkbox"
              checked={createPaymentLink}
              onChange={(e) => setCreatePaymentLink(e.target.checked)}
              className="accent-[#09090B] mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1]"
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
