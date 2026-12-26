"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  FileText,
  Inbox,
  MessageSquare,
  Play,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from "@/components/ui";
import {
  apiError,
  dashBasePath,
  formatCurrency,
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

interface PriceCheck {
  allowed: boolean;
  offeredPrice: number;
  discountPct: number;
  reason?: string;
}

interface SimResult {
  intent: string;
  stage: string;
  draft: {
    body: string;
    requiresHitl: boolean;
    priceCheck?: PriceCheck;
  };
  audit: {
    passed: boolean;
    notes: string[];
  };
  priceCheck: PriceCheck;
  leadId: string | null;
  draftId: string | null;
  offerId: string | null;
}

interface RunState {
  result: SimResult;
  currency: string;
  productName: string;
}

const PRESETS = [
  {
    label: "Tanya harga",
    message: "Berapa harga paketnya?",
    discount: 0,
  },
  {
    label: "Minta diskon",
    message: "Harga masih tinggi, bisa diskon 20% buat tim kami?",
    discount: 20,
  },
  {
    label: "Siap bayar",
    message: "Oke deal, kirim link pembayarannya.",
    discount: 0,
  },
  {
    label: "Berhenti",
    message: "STOP, jangan hubungi saya lagi.",
    discount: 0,
  },
] as const;

export default function SimulatorPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  const base = dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const canRun = Boolean(membership && membership.role !== "viewer");

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [productId, setProductId] = useState("");
  const [leadName, setLeadName] = useState("Budi");
  const [message, setMessage] = useState(
    "Harga masih tinggi, bisa diskon 20% buat tim kami?"
  );
  const [discount, setDiscount] = useState(20);
  const [persist, setPersist] = useState(false);

  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [run, setRun] = useState<RunState | null>(null);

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
        const activeProducts = (data.products ?? []).filter((p) => p.active);
        setProducts(activeProducts);
        setProductId((current) =>
          activeProducts.some((p) => p.id === current)
            ? current
            : (activeProducts[0]?.id ?? "")
        );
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

  const selectedProduct = products.find((p) => p.id === productId) ?? null;

  async function handleRun(e: FormEvent) {
    e.preventDefault();
    if (running || !canRun || !selectedProduct) return;
    setRunError(null);
    if (!message.trim()) {
      setRunError("Tulis pesan prospek terlebih dahulu.");
      return;
    }
    setRunning(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/dealing/simulate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          leadName: leadName.trim() || "Prospek",
          message: message.trim(),
          requestedDiscountPct: discount,
          persist,
        }),
      });
      if (!res.ok) {
        setRunError(await apiError(res, "Simulasi gagal dijalankan."));
        setRun(null);
        return;
      }
      const data = (await res.json()) as SimResult;
      setRun({
        result: data,
        currency: selectedProduct.currency,
        productName: selectedProduct.name,
      });
    } catch {
      setRunError("Tidak dapat terhubung ke server. Coba lagi.");
      setRun(null);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Simulator dealing"
        description="Uji balasan prospek terhadap produk nyata di PostgreSQL. Klasifikasi niat deterministik berjalan lebih dulu, lalu LLM fallback bila tersedia; Fact & Price Auditor memeriksa klaim sebelum draf lolos."
      />

      {!canRun ? (
        <Alert tone="info" className="mt-6">
          Peran Viewer tidak dapat menjalankan simulasi. Masuk sebagai Operator,
          Admin, atau Owner untuk menguji dealing.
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
          <Spinner label="Memuat produk…" />
        </div>
      ) : !loadError && products.length === 0 ? (
        <div className="mt-7">
          <EmptyState
            icon={<FileText size={18} aria-hidden="true" />}
            title="Belum ada produk aktif"
            description="Simulator membutuhkan minimal satu produk aktif dengan guardrail harga. Tambahkan produk terlebih dahulu."
            action={
              <Link
                href={`${base}/products`}
                className="inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
              >
                Kelola produk
              </Link>
            }
          />
        </div>
      ) : !loadError ? (
        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          <Card className="p-5 sm:p-6 lg:col-span-6">
            <form onSubmit={handleRun} className="space-y-5">
              {runError ? <Alert>{runError}</Alert> : null}

              <Field
                label="Produk"
                htmlFor="sim-product"
                hint={
                  selectedProduct
                    ? `Harga dasar ${formatCurrency(selectedProduct.basePrice, selectedProduct.currency)} · lantai ${formatCurrency(selectedProduct.minPrice, selectedProduct.currency)} · diskon maks ${selectedProduct.maxDiscountPct}%`
                    : undefined
                }
              >
                <Select
                  id="sim-product"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  disabled={!canRun}
                >
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.sku})
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Nama prospek" htmlFor="sim-lead">
                <Input
                  id="sim-lead"
                  value={leadName}
                  maxLength={200}
                  onChange={(e) => setLeadName(e.target.value)}
                  disabled={!canRun}
                  placeholder="Budi"
                />
              </Field>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="sim-message"
                    className="text-[13px] font-medium text-[#3F3F46]"
                  >
                    Pesan prospek
                  </label>
                  <span className="text-[12px] text-[#71717A]">
                    {message.length}/8000
                  </span>
                </div>
                <div className="mt-1.5">
                  <Textarea
                    id="sim-message"
                    rows={4}
                    required
                    maxLength={8000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    disabled={!canRun}
                  />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={!canRun}
                      onClick={() => {
                        setMessage(preset.message);
                        setDiscount(preset.discount);
                      }}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-[#F4F4F5] px-2.5 text-[13px] font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="sim-discount"
                    className="text-[13px] font-medium text-[#3F3F46]"
                  >
                    Permintaan diskon
                  </label>
                  <span className="tabular-nums text-[16px] font-semibold text-[#2563EB]">
                    {discount}%
                  </span>
                </div>
                <input
                  id="sim-discount"
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={discount}
                  disabled={!canRun}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="tabular-nums mt-1 flex justify-between text-[12px] text-[#52525B]">
                  <span>0%</span>
                  <span>15%</span>
                  <span>30%</span>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-[#F1F5F9] bg-[#FAFAFA] p-3 text-[13px] leading-relaxed text-[#3F3F46]">
                <input
                  type="checkbox"
                  checked={persist}
                  disabled={!canRun}
                  onChange={(e) => setPersist(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#2563EB]"
                />
                <span>
                  Simpan ke database
                  <span className="mt-0.5 block text-[12px] text-[#52525B]">
                    Membuat Lead, ConversationMessage, OutboundDraft, dan
                    DealOffer jika lolos audit.
                  </span>
                </span>
              </label>

              <Button type="submit" disabled={running || !canRun} className="h-11 w-full">
                <Play size={15} aria-hidden="true" />
                {running ? "Menjalankan simulasi…" : "Jalankan simulasi"}
              </Button>
            </form>
          </Card>

          <div className="lg:col-span-6">
            <Card className="p-5 sm:p-6 lg:sticky lg:top-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[16px] font-semibold text-[#09090B]">
                  Hasil simulasi
                </h2>
                {run ? (
                  <span className="truncate text-[12px] text-[#52525B]">
                    {run.productName}
                  </span>
                ) : null}
              </div>

              {!run ? (
                <div className="mt-5">
                  <EmptyState
                    icon={<MessageSquare size={18} aria-hidden="true" />}
                    title="Belum ada hasil"
                    description="Pilih produk, tulis pesan prospek, lalu jalankan simulasi untuk melihat intent, tahap negosiasi, guardrail harga, dan draf yang diaudit."
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="info">Intent: {run.result.intent}</Badge>
                    <Badge tone="neutral">Tahap: {run.result.stage}</Badge>
                    <Badge tone={run.result.draft.requiresHitl ? "warning" : "success"}>
                      {run.result.draft.requiresHitl ? "Wajib HITL" : "Tanpa HITL"}
                    </Badge>
                    <Badge tone={run.result.priceCheck.allowed ? "success" : "danger"}>
                      {run.result.priceCheck.allowed
                        ? "Guardrail lolos"
                        : "Guardrail menolak"}
                    </Badge>
                    <Badge tone={run.result.audit.passed ? "success" : "warning"}>
                      {run.result.audit.passed ? "Auditor lulus" : "Auditor mencatat temuan"}
                    </Badge>
                  </div>

                  <div>
                    <p className="text-[13px] font-medium text-[#3F3F46]">
                      Draf balasan AI
                    </p>
                    <div className="mt-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-[14px] leading-relaxed whitespace-pre-wrap text-[#09090B]">
                      {run.result.draft.body}
                    </div>
                  </div>

                  <div className="border-t border-[#F1F5F9] pt-4">
                    <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#3F3F46]">
                      {run.result.priceCheck.allowed ? (
                        <ShieldCheck size={15} aria-hidden="true" className="text-[#047857]" />
                      ) : (
                        <ShieldAlert size={15} aria-hidden="true" className="text-[#B91C1C]" />
                      )}
                      Guardrail harga
                    </p>
                    <dl className="mt-2.5 grid grid-cols-2 gap-3 text-[13px]">
                      <div className="rounded-lg bg-[#FAFAFA] px-3 py-2">
                        <dt className="text-[12px] text-[#52525B]">Harga ditawarkan</dt>
                        <dd className="tabular-nums mt-0.5 font-medium text-[#09090B]">
                          {formatCurrency(run.result.priceCheck.offeredPrice, run.currency)}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-[#FAFAFA] px-3 py-2">
                        <dt className="text-[12px] text-[#52525B]">Diskon diminta</dt>
                        <dd className="tabular-nums mt-0.5 font-medium text-[#09090B]">
                          {run.result.priceCheck.discountPct}%
                        </dd>
                      </div>
                    </dl>
                    {run.result.priceCheck.reason ? (
                      <Alert className="mt-3">{run.result.priceCheck.reason}</Alert>
                    ) : null}
                  </div>

                  <div className="border-t border-[#F1F5F9] pt-4">
                    <p className="text-[13px] font-medium text-[#3F3F46]">
                      Fact &amp; Price Auditor
                    </p>
                    {run.result.audit.passed ? (
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#047857]">
                        Semua klaim sesuai deskripsi dan fakta terverifikasi
                        produk.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1.5">
                        {run.result.audit.notes.map((note) => (
                          <li
                            key={note}
                            className="flex gap-2 text-[13px] leading-relaxed text-[#92400E]"
                          >
                            <span aria-hidden="true">•</span>
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {run.result.leadId || run.result.draftId || run.result.offerId ? (
                    <div className="rounded-lg border border-[#F1F5F9] bg-[#FAFAFA] p-3.5">
                      <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#3F3F46]">
                        <Inbox size={15} aria-hidden="true" />
                        Tersimpan ke database
                      </p>
                      <dl className="mt-2 space-y-1 font-mono text-[12px] break-all text-[#52525B]">
                        {run.result.leadId ? (
                          <div>lead: {run.result.leadId}</div>
                        ) : null}
                        {run.result.draftId ? (
                          <div>draft: {run.result.draftId}</div>
                        ) : null}
                        {run.result.offerId ? (
                          <div>offer: {run.result.offerId}</div>
                        ) : null}
                      </dl>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link
                          href={`${base}/offers`}
                          className="text-[13px] font-medium text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-4 hover:decoration-[#2563EB]"
                        >
                          Lihat penawaran
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
