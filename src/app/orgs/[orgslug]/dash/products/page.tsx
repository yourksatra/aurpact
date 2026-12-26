"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
  Spinner,
  Textarea,
} from "@/components/ui";
import { apiError, formatCurrency } from "@/lib/utils";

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

  return (
    <div>
      <PageHeader
        title="Produk & guardrail"
        description="Katalog produk dengan harga dasar, harga lantai, batas diskon, dan fakta terverifikasi yang dipakai auditor."
        actions={
          canEdit ? (
            <Button onClick={openCreate}>
              <Plus size={16} aria-hidden="true" />
              Tambah produk
            </Button>
          ) : null
        }
      />

      {!canEdit ? (
        <Alert tone="info" className="mt-6">
          Peran Viewer hanya dapat melihat katalog. Hubungi Owner atau Admin
          workspace untuk mengubah produk.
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
          <Spinner label="Memuat katalog…" />
        </div>
      ) : !loadError && products.length === 0 ? (
        <div className="mt-7">
          <EmptyState
            title="Belum ada produk"
            description="Tambahkan produk pertama untuk mengunci harga dasar, harga lantai, batas diskon, dan fakta terverifikasi sebelum dipakai simulator."
            action={
              canEdit ? (
                <Button onClick={openCreate}>
                  <Plus size={16} aria-hidden="true" />
                  Tambah produk pertama
                </Button>
              ) : null
            }
          />
        </div>
      ) : !loadError ? (
        <Card className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-[14px]">
              <thead className="border-b border-[#E2E8F0] bg-[#FAFAFA] text-[12px] font-medium tracking-[0.04em] text-[#71717A] uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Produk</th>
                  <th className="px-5 py-3 text-right font-medium">Harga dasar</th>
                  <th className="px-5 py-3 text-right font-medium">Harga lantai</th>
                  <th className="px-5 py-3 text-right font-medium">Diskon maks</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Fakta</th>
                  {canEdit ? (
                    <th className="px-5 py-3 text-right font-medium">Aksi</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className="border-b border-[#F1F5F9] last:border-0 align-top"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#09090B]">{product.name}</p>
                      <p className="mt-0.5 text-[12px] text-[#52525B]">
                        {product.sku} · {product.currency}
                      </p>
                      <p className="mt-1 max-w-[36ch] text-[12px] leading-relaxed text-[#52525B]">
                        {product.description.length > 110
                          ? `${product.description.slice(0, 110)}…`
                          : product.description}
                      </p>
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-right font-medium text-[#09090B]">
                      {formatCurrency(product.basePrice, product.currency)}
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-right text-[#3F3F46]">
                      {formatCurrency(product.minPrice, product.currency)}
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-right text-[#3F3F46]">
                      {product.maxDiscountPct}%
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={product.active ? "success" : "neutral"}>
                        {product.active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-[13px] text-[#52525B]">
                      {product.verifiedFacts.length}
                    </td>
                    {canEdit ? (
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(product)}
                            aria-label={`Ubah ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleting(product);
                            }}
                            aria-label={`Hapus ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    ) : null}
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
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button type="submit" form="product-form" disabled={saving}>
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
            <Field label="Harga dasar" htmlFor="product-base" hint="Dalam satuan mata uang terkecil.">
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
            <Field label="Harga lantai" htmlFor="product-min" hint="Batas bawah harga setelah diskon.">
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
              onChange={(e) =>
                setForm({ ...form, verifiedFacts: e.target.value })
              }
              placeholder={"Garansi onboarding 14 hari\nIntegrasi 2 kanal percakapan"}
            />
          </Field>

          <label className="flex items-center gap-2.5 text-[14px] text-[#09090B]">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded border-[#CBD5E1] accent-[#2563EB]"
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
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
            >
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleteBusy}>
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
