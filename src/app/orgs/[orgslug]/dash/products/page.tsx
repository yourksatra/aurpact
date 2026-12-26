"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import {
  Package,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Spinner,
  Textarea,
} from "@/components/ui";
import { apiError, cn, formatCurrency } from "@/lib/utils";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  description: string;
  basePrice: number;
  minPrice: number;
  maxDiscountPct: number;
  currency: string;
  active: boolean;
  verifiedFacts: string[];
}

interface ProductForm {
  sku: string;
  name: string;
  description: string;
  basePrice: string;
  minPrice: string;
  maxDiscountPct: string;
  currency: string;
  verifiedFacts: string;
  active: boolean;
}

const EMPTY_FORM: ProductForm = {
  sku: "",
  name: "",
  description: "",
  basePrice: "",
  minPrice: "",
  maxDiscountPct: "0",
  currency: "IDR",
  verifiedFacts: "",
  active: true,
};

function productInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ProductsPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const canEdit = Boolean(membership && membership.role !== "viewer");

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(null);

    (async () => {
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/products`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat produk."));
        const data = (await res.json()) as { products: ProductRow[] };
        if (!active) return;
        setProducts(data.products ?? []);
      } catch (err) {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat produk.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [orgslug, reload]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(product: ProductRow) {
    setEditing(product);
    setForm({
      sku: product.sku,
      name: product.name,
      description: product.description,
      basePrice: String(product.basePrice),
      minPrice: String(product.minPrice),
      maxDiscountPct: String(product.maxDiscountPct),
      currency: product.currency,
      verifiedFacts: product.verifiedFacts.join("\n"),
      active: product.active,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (saving || !canEdit) return;
    setFormError(null);

    const basePrice = Number(form.basePrice);
    const minPrice = Number(form.minPrice);
    const maxDiscountPct = Number(form.maxDiscountPct || "0");
    const currency = form.currency.trim().toUpperCase();

    if (!form.name.trim() || !form.sku.trim() || !form.description.trim()) {
      setFormError("Nama, SKU, dan deskripsi wajib diisi.");
      return;
    }
    if (!Number.isInteger(basePrice) || basePrice <= 0) {
      setFormError("Harga dasar harus bilangan bulat positif.");
      return;
    }
    if (!Number.isInteger(minPrice) || minPrice <= 0) {
      setFormError("Harga lantai harus bilangan bulat positif.");
      return;
    }
    if (minPrice > basePrice) {
      setFormError("Harga lantai tidak boleh melebihi harga dasar.");
      return;
    }
    if (!Number.isInteger(maxDiscountPct) || maxDiscountPct < 0 || maxDiscountPct > 100) {
      setFormError("Batas diskon harus bilangan bulat 0–100.");
      return;
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      setFormError("Mata uang harus kode 3 huruf, misal IDR.");
      return;
    }

    const payload = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      description: form.description.trim(),
      basePrice,
      minPrice,
      maxDiscountPct,
      currency,
      active: form.active,
      verifiedFacts: form.verifiedFacts
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    };

    setSaving(true);
    try {
      const url = editing
        ? `/api/orgs/${orgslug}/products/${editing.id}`
        : `/api/orgs/${orgslug}/products`;
      const res = await apiFetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setFormError(await apiError(res, "Gagal menyimpan produk."));
        return;
      }
      setModalOpen(false);
      setReload((n) => n + 1);
    } catch {
      setFormError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/products/${deleting.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setDeleteError(await apiError(res, "Gagal menghapus produk."));
        return;
      }
      setDeleting(null);
      setReload((n) => n + 1);
    } catch {
      setDeleteError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setDeleteBusy(false);
    }
  }

  const activeCount = products.filter((p) => p.active).length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
            Katalog &amp; guardrail harga
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
            Produk
          </h1>
          <p className="mt-1.5 max-w-[64ch] text-[14px] leading-relaxed text-[#525A62]">
            Harga dasar, harga lantai, batas diskon, dan fakta terverifikasi yang
            dipakai Fact &amp; Price Auditor sebelum draf AI dibuat.
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F8F000] px-4 text-[13px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#EAE200]"
          >
            <Plus size={16} aria-hidden="true" />
            Tambah produk
          </button>
        ) : null}
      </header>

      {!canEdit ? (
        <Alert
          tone="info"
          className="rounded-[16px] border-transparent bg-[#DDE3E8] text-[#1F242A]"
        >
          Peran Viewer hanya dapat melihat katalog. Hubungi Owner atau Admin workspace
          untuk mengubah produk.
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

      {loading ? (
        <div className="py-16">
          <Spinner label="Memuat katalog…" />
        </div>
      ) : !loadError && products.length === 0 ? (
        <EmptyState
          icon={<Package size={18} aria-hidden="true" />}
          title="Belum ada produk"
          description="Tambahkan produk pertama untuk mengunci harga dasar, harga lantai, batas diskon, dan fakta terverifikasi sebelum dipakai simulator."
          action={
            canEdit ? (
              <Button
                onClick={openCreate}
                className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200]"
              >
                <Plus size={16} aria-hidden="true" />
                Tambah produk pertama
              </Button>
            ) : null
          }
        />
      ) : !loadError ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#1F242A] px-3.5 py-1.5 text-[12px] font-semibold text-white">
              {products.length} SKU
            </span>
            <span className="rounded-full bg-[#DDF2B5] px-3.5 py-1.5 text-[12px] font-semibold text-[#2D4711]">
              {activeCount} aktif
            </span>
            <span className="rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#525A62]">
              {products.length - activeCount} nonaktif
            </span>
          </div>
          <ul className="space-y-3">
            {products.map((product, index) => (
              <li key={product.id}>
                <article
                  className={cn(
                    "rounded-[22px] p-4 sm:p-5",
                    index % 2 === 1
                      ? "bg-[#DDE3E8]"
                      : "bg-white shadow-[0_1px_0_rgba(15,20,25,0.05)]"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F242A] text-[12px] font-bold text-white">
                      {productInitials(product.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                            {product.name}
                          </h2>
                          <p className="mt-0.5 text-[12px] text-[#525A62]">
                            {product.sku} · {product.currency}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                            product.active
                              ? "bg-[#DDF2B5] text-[#2D4711]"
                              : "bg-[#E5E9ED] text-[#4B5563]"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              product.active ? "bg-[#65A30D]" : "bg-[#6B7280]"
                            )}
                            aria-hidden="true"
                          />
                          {product.active ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>

                      <p className="mt-2.5 max-w-[80ch] text-[13px] leading-relaxed text-[#4B5563]">
                        {product.description}
                      </p>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-black/5 pt-3.5 sm:grid-cols-4">
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Harga dasar
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[14px] font-semibold text-[#1F242A]">
                            {formatCurrency(product.basePrice, product.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Harga lantai
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[13px] font-medium text-[#1F242A]">
                            {formatCurrency(product.minPrice, product.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Diskon maks
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[13px] font-medium text-[#1F242A]">
                            {product.maxDiscountPct}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Fakta terverifikasi
                          </dt>
                          <dd className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1F242A]">
                            <ShieldCheck
                              size={14}
                              aria-hidden="true"
                              className="text-[#2D4711]"
                            />
                            {product.verifiedFacts.length} butir
                          </dd>
                        </div>
                      </dl>

                      {product.verifiedFacts.length > 0 ? (
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                          {product.verifiedFacts.slice(0, 4).map((fact) => (
                            <li
                              key={fact}
                              className="max-w-full truncate rounded-full bg-black/[0.04] px-2.5 py-1 text-[11.5px] text-[#4B5563]"
                              title={fact}
                            >
                              {fact}
                            </li>
                          ))}
                          {product.verifiedFacts.length > 4 ? (
                            <li className="rounded-full bg-black/[0.04] px-2.5 py-1 text-[11.5px] text-[#4B5563]">
                              +{product.verifiedFacts.length - 4} lagi
                            </li>
                          ) : null}
                        </ul>
                      ) : null}

                      {canEdit ? (
                        <div className="mt-4 flex items-center justify-end gap-2 border-t border-black/5 pt-3.5">
                          <button
                            type="button"
                            onClick={() => openEdit(product)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#F1F4F6]"
                          >
                            <Pencil size={13} aria-hidden="true" />
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleting(product);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FEE2E2] px-3.5 text-[12px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FED7D7]"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            Hapus
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? "Ubah produk" : "Tambah produk"}
        description={
          editing
            ? "Perubahan harga dan batas diskon langsung berlaku untuk simulasi berikutnya."
            : "Harga dan batas diskon disimpan di PostgreSQL dan dipakai guardrail backend."
        }
        size="lg"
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
              form="product-form"
              className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
              disabled={saving}
            >
              {saving ? "Menyimpan…" : editing ? "Simpan perubahan" : "Tambah produk"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSave} className="space-y-4">
          {formError ? <Alert>{formError}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama produk" htmlFor="product-name">
              <Input
                id="product-name"
                required
                maxLength={200}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Aurpact Growth Plan"
              />
            </Field>
            <Field label="SKU" htmlFor="product-sku">
              <Input
                id="product-sku"
                required
                maxLength={100}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="GROWTH-01"
              />
            </Field>
          </div>

          <Field label="Deskripsi" htmlFor="product-description">
            <Textarea
              id="product-description"
              required
              maxLength={4000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ringkasan paket dan cakupan layanan yang boleh disebut AI."
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Harga dasar"
              htmlFor="product-base"
              hint="Dalam satuan mata uang terkecil."
            >
              <Input
                id="product-base"
                type="number"
                min={1}
                step={1}
                required
                value={form.basePrice}
                onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                placeholder="2500000"
              />
            </Field>
            <Field
              label="Harga lantai"
              htmlFor="product-min"
              hint="Batas bawah harga setelah diskon."
            >
              <Input
                id="product-min"
                type="number"
                min={1}
                step={1}
                required
                value={form.minPrice}
                onChange={(e) => setForm({ ...form, minPrice: e.target.value })}
                placeholder="2000000"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Batas diskon (%)" htmlFor="product-discount">
              <Input
                id="product-discount"
                type="number"
                min={0}
                max={100}
                step={1}
                required
                value={form.maxDiscountPct}
                onChange={(e) =>
                  setForm({ ...form, maxDiscountPct: e.target.value })
                }
              />
            </Field>
            <Field label="Mata uang" htmlFor="product-currency">
              <Input
                id="product-currency"
                required
                maxLength={3}
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value.toUpperCase() })
                }
                placeholder="IDR"
              />
            </Field>
          </div>

          <Field
            label="Fakta terverifikasi"
            htmlFor="product-facts"
            hint="Satu fakta per baris. Auditor hanya meloloskan klaim yang persis ada di daftar ini atau di deskripsi produk."
          >
            <Textarea
              id="product-facts"
              rows={4}
              value={form.verifiedFacts}
              onChange={(e) => setForm({ ...form, verifiedFacts: e.target.value })}
              placeholder={"Garansi onboarding 14 hari\nIntegrasi 2 kanal percakapan"}
            />
          </Field>

          <label className="flex items-center gap-2.5 text-[14px] text-[#1F242A]">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="accent-[#1F242A] h-4 w-4 rounded border-[#CBD5E1]"
            />
            Produk aktif dan tersedia untuk simulator
          </label>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => {
          if (!deleteBusy) setDeleting(null);
        }}
        title="Hapus produk?"
        description={
          deleting
            ? `"${deleting.name}" akan dihapus dari katalog. Produk yang sudah memiliki penawaran tidak dapat dihapus.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-full"
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              className="rounded-full"
              onClick={handleDelete}
              disabled={deleteBusy}
            >
              {deleteBusy ? "Menghapus…" : "Hapus produk"}
            </Button>
          </>
        }
      >
        {deleteError ? <Alert>{deleteError}</Alert> : null}
      </Modal>
    </div>
  );
}
