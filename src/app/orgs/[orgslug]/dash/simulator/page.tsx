"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  ArrowUpRight,
  FileText,
  MessageSquare,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, EmptyState, Spinner } from "@/components/ui";
import { apiError, dashBasePath, formatCurrency } from "@/lib/utils";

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
  maxDiscountPct: number;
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

const INTENT_LABELS: Record<string, string> = {
  interested: "Tertarik",
  price: "Tanya harga",
  objection: "Bantahan / nego",
  close: "Siap bayar",
  not_now: "Tunda",
  question: "Pertanyaan",
  opt_out: "Berhenti",
  other: "Lainnya",
};

function Gauge({
  pct,
  value,
  label,
  tone,
}: {
  pct: number;
  value: string;
  label: string;
  tone: "yellow" | "red";
}) {
  const arc = 251.33;
  const clamped = Math.min(100, Math.max(0, pct));
  const color = tone === "red" ? "#B91C1C" : "#F8F000";
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 200 118"
        className="h-auto w-[200px] max-w-full"
        role="img"
        aria-label={`${label}: ${value}`}
      >
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="#2E343B"
          strokeWidth="14"
          strokeLinecap="round"
          opacity="0.18"
        />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${(arc * clamped) / 100} ${arc}`}
          className="transition-all duration-500"
        />
        <text
          x="100"
          y="84"
          textAnchor="middle"
          className="tabular-nums"
          fill="#1F242A"
          fontSize="30"
          fontWeight="700"
          letterSpacing="-1"
        >
          {value}
        </text>
      </svg>
      <p className="-mt-1 text-center text-[12px] font-semibold text-[#525A62]">{label}</p>
    </div>
  );
}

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
  const [persist, setPersist] = useState(true);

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
        return;
      }
      const data = (await res.json()) as SimResult;
      setRun({
        result: data,
        currency: selectedProduct.currency,
        productName: selectedProduct.name,
        maxDiscountPct: selectedProduct.maxDiscountPct,
      });
    } catch {
      setRunError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
            Dealing Brain Console
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
            Simulator dealing
          </h1>
          <p className="mt-1.5 max-w-[66ch] text-[14px] leading-relaxed text-[#525A62]">
            Uji pesan prospek terhadap produk nyata di PostgreSQL. Klasifikasi intent
            deterministik berjalan lebih dulu, lalu Fact &amp; Price Auditor memeriksa
            klaim dan harga sebelum draf lolos.
          </p>
        </div>
      </header>

      {!canRun ? (
        <Alert
          tone="info"
          className="rounded-[16px] border-transparent bg-[#DDE3E8] text-[#1F242A]"
        >
          Peran Viewer tidak dapat menjalankan simulasi. Masuk sebagai Operator, Admin,
          atau Owner untuk menguji dealing.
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
          <Spinner label="Memuat produk…" />
        </div>
      ) : !loadError && products.length === 0 ? (
        <EmptyState
          icon={<FileText size={18} aria-hidden="true" />}
          title="Belum ada produk aktif"
          description="Simulator membutuhkan minimal satu produk aktif dengan guardrail harga. Tambahkan produk terlebih dahulu."
          action={
            <Link
              href={`${base}/products`}
              className="inline-flex h-10 items-center rounded-full bg-[#F8F000] px-4 text-[13px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200]"
            >
              Kelola produk
            </Link>
          }
        />
      ) : !loadError ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="rounded-[22px] bg-[#2E343B] p-5 text-white sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#363D45] text-[#F8F000]">
                  <Sparkles size={15} aria-hidden="true" />
                </span>
                Pesan prospek
              </h2>
              {selectedProduct ? (
                <span className="hidden rounded-full bg-[#363D45] px-3 py-1 text-[11px] font-medium text-[#CBD5E1] sm:inline-flex">
                  {selectedProduct.sku}
                </span>
              ) : null}
            </div>

            <form onSubmit={handleRun} className="mt-5 space-y-5">
              {runError ? (
                <div
                  role="alert"
                  className="rounded-[16px] bg-[#FEE2E2] px-3.5 py-2.5 text-[13px] text-[#991B1B]"
                >
                  {runError}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sim-product"
                    className="text-[12px] font-medium text-[#CBD5E1]"
                  >
                    Produk
                  </label>
                  <select
                    id="sim-product"
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    disabled={!canRun}
                    className="mt-1.5 h-11 w-full rounded-full border border-white/10 bg-[#363D45] px-4 text-[13.5px] text-white focus:border-[#F8F000] focus:outline-none disabled:opacity-50"
                  >
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} ({product.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="sim-lead"
                    className="text-[12px] font-medium text-[#CBD5E1]"
                  >
                    Nama prospek
                  </label>
                  <input
                    id="sim-lead"
                    value={leadName}
                    maxLength={200}
                    disabled={!canRun}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Budi"
                    className="mt-1.5 h-11 w-full rounded-full border border-white/10 bg-[#363D45] px-4 text-[13.5px] text-white placeholder:text-[#9CA3AF] focus:border-[#F8F000] focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              {selectedProduct ? (
                <p className="rounded-[14px] bg-[#363D45] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#CBD5E1]">
                  Harga dasar{" "}
                  <span className="tabular-nums font-semibold text-white">
                    {formatCurrency(selectedProduct.basePrice, selectedProduct.currency)}
                  </span>{" "}
                  · lantai{" "}
                  <span className="tabular-nums font-semibold text-white">
                    {formatCurrency(selectedProduct.minPrice, selectedProduct.currency)}
                  </span>{" "}
                  · diskon maks{" "}
                  <span className="tabular-nums font-semibold text-white">
                    {selectedProduct.maxDiscountPct}%
                  </span>
                </p>
              ) : null}

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="sim-message"
                    className="text-[12px] font-medium text-[#CBD5E1]"
                  >
                    Pesan masuk
                  </label>
                  <span className="tabular-nums text-[11px] text-[#9CA3AF]">
                    {message.length}/8000
                  </span>
                </div>
                <textarea
                  id="sim-message"
                  rows={4}
                  required
                  maxLength={8000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={!canRun}
                  className="mt-1.5 w-full rounded-[18px] border border-white/10 bg-[#363D45] px-4 py-3 text-[14px] leading-relaxed text-white placeholder:text-[#9CA3AF] focus:border-[#F8F000] focus:outline-none disabled:opacity-50"
                />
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
                      className="inline-flex h-9 items-center justify-center rounded-full bg-[#363D45] px-2.5 text-[12px] font-medium text-white transition-colors hover:bg-[#3E464F] disabled:cursor-not-allowed disabled:opacity-50"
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
                    className="text-[12px] font-medium text-[#CBD5E1]"
                  >
                    Permintaan diskon
                  </label>
                  <span className="tabular-nums text-[17px] font-semibold text-[#F8F000]">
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
                  className="accent-[#F8F000] mt-2 h-2 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="tabular-nums mt-1 flex justify-between text-[11px] text-[#9CA3AF]">
                  <span>0%</span>
                  <span>15%</span>
                  <span>30%</span>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-[16px] bg-[#363D45] p-3.5 text-[13px] leading-relaxed text-white">
                <input
                  type="checkbox"
                  checked={persist}
                  disabled={!canRun}
                  onChange={(e) => setPersist(e.target.checked)}
                  className="accent-[#F8F000] mt-0.5 h-4 w-4 shrink-0 rounded border-white/20"
                />
                <span>
                  Simpan ke database
                  <span className="mt-0.5 block text-[12px] text-[#CBD5E1]">
                    Membuat Lead, ConversationMessage, OutboundDraft, dan DealOffer
                    jika lolos audit. Nonaktifkan untuk uji cepat tanpa menyimpan.
                  </span>
                </span>
              </label>

              <button
                type="submit"
                disabled={running || !canRun}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F8F000] text-[14px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play size={15} aria-hidden="true" />
                {running ? "Menjalankan simulasi…" : "Jalankan simulasi"}
              </button>
            </form>
          </section>

          <section className="rounded-[22px] bg-[#DDE3E8] p-5 sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                Hasil simulasi
              </h2>
              {run ? (
                <span className="truncate rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#525A62]">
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
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[#1F242A] px-2.5 py-1 text-[11px] font-semibold text-white">
                    Intent: {INTENT_LABELS[run.result.intent] ?? run.result.intent}
                  </span>
                  <span className="rounded-full bg-[#E5E9ED] px-2.5 py-1 text-[11px] font-semibold text-[#4B5563]">
                    Tahap: {run.result.stage}
                  </span>
                  <span
                    className={
                      run.result.draft.requiresHitl
                        ? "rounded-full bg-[#F8F000] px-2.5 py-1 text-[11px] font-semibold text-[#1F242A]"
                        : "rounded-full bg-[#DDF2B5] px-2.5 py-1 text-[11px] font-semibold text-[#2D4711]"
                    }
                  >
                    {run.result.draft.requiresHitl ? "Wajib HITL" : "Tanpa HITL"}
                  </span>
                  <span
                    className={
                      run.result.priceCheck.allowed
                        ? "rounded-full bg-[#DDF2B5] px-2.5 py-1 text-[11px] font-semibold text-[#2D4711]"
                        : "rounded-full bg-[#FEE2E2] px-2.5 py-1 text-[11px] font-semibold text-[#991B1B]"
                    }
                  >
                    {run.result.priceCheck.allowed
                      ? "Guardrail lolos"
                      : "Guardrail menolak"}
                  </span>
                  <span
                    className={
                      run.result.audit.passed
                        ? "rounded-full bg-[#DDF2B5] px-2.5 py-1 text-[11px] font-semibold text-[#2D4711]"
                        : "rounded-full bg-[#FEE2E2] px-2.5 py-1 text-[11px] font-semibold text-[#991B1B]"
                    }
                  >
                    {run.result.audit.passed ? "Auditor lulus" : "Auditor mencatat temuan"}
                  </span>
                </div>

                <section className="rounded-[18px] bg-white p-4">
                  <p className="text-[11px] font-semibold tracking-[0.1em] text-[#525A62] uppercase">
                    Draf balasan AI
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-wrap text-[#1F242A]">
                    {run.result.draft.body}
                  </p>
                </section>

                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col items-center justify-center rounded-[18px] bg-white p-3">
                    <Gauge
                      pct={
                        run.result.priceCheck.allowed
                          ? Math.min(
                              100,
                              Math.max(
                                8,
                                (run.result.priceCheck.discountPct /
                                  Math.max(run.maxDiscountPct, 1)) *
                                  100
                              )
                            )
                          : 100
                      }
                      value={`${run.result.priceCheck.discountPct}%`}
                      label={
                        run.result.priceCheck.allowed
                          ? "Diskon dalam batas guardrail"
                          : "Diskon melewati guardrail"
                      }
                      tone={run.result.priceCheck.allowed ? "yellow" : "red"}
                    />
                  </div>
                  <div className="rounded-[18px] bg-white p-4">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1F242A]">
                      {run.result.priceCheck.allowed ? (
                        <ShieldCheck size={15} aria-hidden="true" className="text-[#2D4711]" />
                      ) : (
                        <ShieldAlert size={15} aria-hidden="true" className="text-[#991B1B]" />
                      )}
                      Guardrail harga
                    </p>
                    <dl className="mt-3 space-y-2 text-[12.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525A62]">Harga ditawarkan</dt>
                        <dd className="tabular-nums font-semibold text-[#1F242A]">
                          {formatCurrency(run.result.priceCheck.offeredPrice, run.currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525A62]">Batas diskon produk</dt>
                        <dd className="tabular-nums font-semibold text-[#1F242A]">
                          {run.maxDiscountPct}%
                        </dd>
                      </div>
                    </dl>
                    {run.result.priceCheck.reason ? (
                      <p className="mt-2.5 rounded-[12px] bg-[#FEE2E2] px-3 py-2 text-[12px] leading-relaxed text-[#991B1B]">
                        {run.result.priceCheck.reason}
                      </p>
                    ) : null}
                  </div>
                </section>

                <section className="rounded-[18px] bg-white p-4">
                  <p className="text-[12px] font-semibold text-[#1F242A]">
                    Fact &amp; Price Auditor
                  </p>
                  {run.result.audit.passed ? (
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#2D4711]">
                      Semua klaim sesuai deskripsi dan fakta terverifikasi produk.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1.5">
                      {run.result.audit.notes.map((note) => (
                        <li
                          key={note}
                          className="flex gap-2 text-[12.5px] leading-relaxed text-[#991B1B]"
                        >
                          <span aria-hidden="true">•</span>
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {run.result.leadId || run.result.draftId || run.result.offerId ? (
                  <section className="rounded-[18px] bg-[#2E343B] p-4 text-white">
                    <p className="text-[12px] font-semibold text-[#F8F000]">
                      Tersimpan ke database
                    </p>
                    <dl className="mt-2 space-y-1 font-mono text-[11.5px] break-all text-[#CBD5E1]">
                      {run.result.leadId ? <div>lead: {run.result.leadId}</div> : null}
                      {run.result.draftId ? <div>draft: {run.result.draftId}</div> : null}
                      {run.result.offerId ? <div>offer: {run.result.offerId}</div> : null}
                    </dl>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`${base}/outbox`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#363D45] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#3E464F]"
                      >
                        Buka Outbox
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </Link>
                      <Link
                        href={`${base}/leads`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#363D45] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#3E464F]"
                      >
                        Lihat lead
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </Link>
                      <Link
                        href={`${base}/offers`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#363D45] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#3E464F]"
                      >
                        Lihat penawaran
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </Link>
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
