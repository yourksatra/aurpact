"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  Ban,
  Building2,
  CheckCircle2,
  Copy,
  FileText,
  Landmark,
  ReceiptText,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Spinner,
  Textarea,
} from "@/components/ui";
import {
  apiError,
  cn,
  dashBasePath,
  formatCurrency,
  formatDate,
} from "@/lib/utils";

interface BankSnapshot {
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  instructions?: string;
  invoicePrefix?: string;
}

interface InvoiceRow {
  id: string;
  offerId: string;
  number: string;
  amount: number;
  currency: string;
  status: "unpaid" | "awaiting_verification" | "paid" | "void" | string;
  bankSnapshot: unknown;
  paymentNote: string | null;
  voidReason: string | null;
  issuedAt: string;
  paidAt: string | null;
  voidedAt: string | null;
  verifiedBy: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
  offer: {
    id: string;
    status: string;
    lead: { id: string; name: string; contact: string };
    product: { id: string; name: string };
  };
}

interface PaymentConfigRow {
  providerKey: string;
  publicConfig: Record<string, unknown>;
  enabled: boolean;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastError: string | null;
  updatedAt: string;
}

interface SettingsPayload {
  payments: PaymentConfigRow[];
  providers: {
    payments: Record<string, { label: string; description: string }>;
  };
}

type ModalState =
  | { kind: "payment"; invoice: InvoiceRow; note: string }
  | { kind: "verify"; invoice: InvoiceRow }
  | { kind: "void"; invoice: InvoiceRow; reason: string }
  | null;

const STATUS_META: Record<
  string,
  { label: string; tone: "neutral" | "warning" | "success" | "danger" }
> = {
  unpaid: { label: "Belum dibayar", tone: "neutral" },
  awaiting_verification: { label: "Menunggu verifikasi", tone: "warning" },
  paid: { label: "Lunas", tone: "success" },
  void: { label: "Dibatalkan", tone: "danger" },
};

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function readBankSnapshot(value: unknown): BankSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const pick = (key: string) =>
    typeof source[key] === "string" ? (source[key] as string) : undefined;
  return {
    bankName: pick("bankName"),
    accountNumber: pick("accountNumber"),
    accountHolder: pick("accountHolder"),
    instructions: pick("instructions"),
    invoicePrefix: pick("invoicePrefix"),
  };
}

function configString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function PaymentsPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  const base = dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const role = membership?.role ?? "viewer";
  const canManage = role === "owner" || role === "admin";
  const canAct = role !== "viewer";

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [instructions, setInstructions] = useState("");
  const [invoicePrefix, setInvoicePrefix] = useState("INV");

  const [filter, setFilter] = useState<string>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);

  const applySettings = useCallback((data: SettingsPayload) => {
    const config =
      data.payments.find((item) => item.providerKey === "manual-bank-transfer") ?? null;
    setPaymentConfig(config);
    if (config) {
      setBankName(configString(config.publicConfig.bankName));
      setAccountNumber(configString(config.publicConfig.accountNumber));
      setAccountHolder(configString(config.publicConfig.accountHolder));
      setInstructions(configString(config.publicConfig.instructions));
      setInvoicePrefix(configString(config.publicConfig.invoicePrefix, "INV"));
    }
  }, []);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const requests: Promise<Response>[] = [
          apiFetch(`/api/orgs/${orgslug}/invoices`, { signal }),
        ];
        if (canManage) {
          requests.push(
            apiFetch(`/api/orgs/${orgslug}/settings/integrations`, { signal })
          );
        }
        const [invoicesRes, settingsRes] = await Promise.all(requests);
        if (!invoicesRes.ok) {
          throw new Error(await apiError(invoicesRes, "Gagal memuat invoice."));
        }
        const invoiceData = (await invoicesRes.json()) as { invoices: InvoiceRow[] };
        setInvoices(invoiceData.invoices ?? []);
        if (settingsRes) {
          if (!settingsRes.ok) {
            throw new Error(
              await apiError(settingsRes, "Gagal memuat pengaturan pembayaran.")
            );
          }
          applySettings((await settingsRes.json()) as SettingsPayload);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(
          err instanceof Error ? err.message : "Gagal memuat data pembayaran."
        );
      } finally {
        setLoading(false);
      }
    },
    [applySettings, canManage, orgslug]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData, reload]);

  async function refreshInvoices() {
    const res = await apiFetch(`/api/orgs/${orgslug}/invoices`);
    if (res.ok) {
      const data = (await res.json()) as { invoices: InvoiceRow[] };
      setInvoices(data.invoices ?? []);
    } else {
      setReload((n) => n + 1);
    }
  }

  async function saveBankSettings(e: FormEvent) {
    e.preventDefault();
    if (!canManage || busy) return;
    setError(null);
    setNotice(null);
    setBusy("bank-save");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/settings/integrations`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          providerKey: "manual-bank-transfer",
          publicConfig: {
            bankName: bankName.trim(),
            accountNumber: accountNumber.trim(),
            accountHolder: accountHolder.trim(),
            instructions: instructions.trim(),
            invoicePrefix: invoicePrefix.trim().toUpperCase(),
          },
        }),
      });
      if (!res.ok) {
        setError(await apiError(res, "Gagal menyimpan rekening pembayaran."));
        return;
      }
      await loadData();
      setNotice("Pengaturan transfer bank manual tersimpan.");
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function submitModal() {
    if (!modal || busy) return;
    const invoice = modal.invoice;
    setError(null);
    setNotice(null);
    const actionKey = `${invoice.id}:${modal.kind}`;
    setBusy(actionKey);
    try {
      let body: Record<string, unknown>;
      if (modal.kind === "payment") {
        const note = modal.note.trim();
        if (note.length < 3) {
          setError("Catatan bukti pembayaran minimal 3 karakter.");
          return;
        }
        body = { action: "submit_payment", note };
      } else if (modal.kind === "verify") {
        body = { action: "verify_paid" };
      } else {
        const reason = modal.reason.trim();
        if (reason.length < 3) {
          setError("Alasan pembatalan minimal 3 karakter.");
          return;
        }
        body = { action: "void", reason };
      }
      const res = await apiFetch(`/api/orgs/${orgslug}/invoices/${invoice.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError(await apiError(res, "Aksi invoice gagal dijalankan."));
        return;
      }
      setModal(null);
      await refreshInvoices();
      if (modal.kind === "payment") {
        setNotice(`Bukti pembayaran invoice ${invoice.number} dikirim untuk diverifikasi.`);
      } else if (modal.kind === "verify") {
        setNotice(
          `Invoice ${invoice.number} ditandai lunas. Penawaran dan pipeline lead menjadi Menang.`
        );
      } else {
        setNotice(`Invoice ${invoice.number} dibatalkan.`);
      }
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function copyInstructions(invoice: InvoiceRow) {
    const bank = readBankSnapshot(invoice.bankSnapshot);
    const text = [
      `Invoice ${invoice.number}`,
      `Jumlah: ${formatCurrency(invoice.amount, invoice.currency)}`,
      `Bank: ${bank.bankName ?? "—"}`,
      `No. rekening: ${bank.accountNumber ?? "—"}`,
      `Atas nama: ${bank.accountHolder ?? "—"}`,
      bank.instructions ? `Instruksi: ${bank.instructions}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`Instruksi pembayaran invoice ${invoice.number} disalin.`);
    } catch {
      setError("Browser menolak akses clipboard.");
    }
  }

  const counts = useMemo(() => {
    const base: Record<string, number> = {
      unpaid: 0,
      awaiting_verification: 0,
      paid: 0,
      void: 0,
    };
    for (const invoice of invoices) {
      base[invoice.status] = (base[invoice.status] ?? 0) + 1;
    }
    return base;
  }, [invoices]);

  const paidTotal = useMemo(
    () =>
      invoices
        .filter((invoice) => invoice.status === "paid")
        .reduce((sum, invoice) => sum + invoice.amount, 0),
    [invoices]
  );

  const filtered = useMemo(
    () =>
      filter === "all"
        ? invoices
        : invoices.filter((invoice) => invoice.status === filter),
    [filter, invoices]
  );

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-[22px] border border-[#E2E8F0] bg-white">
        <Spinner label="Memuat pembayaran & invoice..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#09090B]">
          Pembayaran &amp; Invoice
        </h1>
        <Alert tone="error">{loadError}</Alert>
        <Button variant="secondary" onClick={() => setReload((n) => n + 1)}>
          Muat ulang
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#52525B] uppercase">
            Transfer bank manual
          </p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Pembayaran &amp; Invoice
          </h1>
          <p className="mt-1.5 max-w-[68ch] text-[14px] leading-relaxed text-[#52525B]">
            Invoice dibuat dari penawaran yang disetujui dengan snapshot rekening dan
            nilai transaksi. Hanya Owner/Admin yang dapat memverifikasi lunas atau
            membatalkan invoice; verifikasi lunas menandai penawaran lunas dan lead
            menjadi Menang.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">
            <ShieldCheck size={13} aria-hidden="true" /> Verifikasi manual
          </Badge>
          <Link
            href={`${base}/offers`}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#09090B] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#18181B]"
          >
            <FileText size={15} aria-hidden="true" /> Lihat Penawaran
          </Link>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {(
          [
            ["Belum dibayar", counts.unpaid, "bg-[#F4F4F5]", "text-[#3F3F46]"],
            ["Menunggu verifikasi", counts.awaiting_verification, "bg-[#FEF3C7]", "text-[#92400E]"],
            ["Lunas", counts.paid, "bg-[#D1FAE5]", "text-[#065F46]"],
            ["Dibatalkan", counts.void, "bg-[#FEE2E2]", "text-[#991B1B]"],
          ] as const
        ).map(([label, count, tone, labelTone]) => (
          <div key={label} className={cn("rounded-[22px] p-4", tone)}>
            <p className={cn("text-[12px] font-medium", labelTone)}>{label}</p>
            <p className="tabular-nums mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
              {count}
            </p>
          </div>
        ))}
      </div>

      {paidTotal > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[22px] bg-[#09090B] px-5 py-4 text-white">
          <span className="text-[13px] text-[#CBD5E1]">Total invoice lunas</span>
          <span className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-[#60A5FA]">
            {formatCurrency(paidTotal, "IDR")}
          </span>
        </div>
      ) : null}

      {canManage ? (
        <form
          onSubmit={saveBankSettings}
          className="space-y-4 rounded-[22px] border border-[#E2E8F0] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#09090B] text-white">
                <Landmark size={16} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#09090B]">
                  Rekening transfer manual
                </h2>
                <p className="text-[12.5px] text-[#52525B]">
                  {paymentConfig?.enabled
                    ? "Aktif — invoice baru memakai snapshot rekening ini."
                    : "Belum aktif — isi detail rekening resmi sebelum membuat invoice."}
                </p>
              </div>
            </div>
            <Badge tone={paymentConfig?.enabled ? "lime" : "warning"}>
              {paymentConfig?.enabled ? "Aktif" : "Belum diatur"}
            </Badge>
          </div>

          {!paymentConfig ? (
            <Alert tone="info">
              Data rekening belum diisi. Detail rekening resmi Aurenco belum tersedia
              sampai diinput oleh Owner/Admin.
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama bank" htmlFor="bank-name">
              <Input
                id="bank-name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="BCA / Mandiri / BNI"
                maxLength={120}
                required
              />
            </Field>
            <Field label="Nomor rekening" htmlFor="bank-account">
              <Input
                id="bank-account"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="1234567890"
                inputMode="numeric"
                maxLength={34}
                required
              />
            </Field>
            <Field label="Atas nama" htmlFor="bank-holder">
              <Input
                id="bank-holder"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="PT Aurenco ..."
                maxLength={120}
                required
              />
            </Field>
            <Field label="Prefix nomor invoice" htmlFor="invoice-prefix" hint="1–12 huruf/angka, contoh INV">
              <Input
                id="invoice-prefix"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                placeholder="INV"
                maxLength={12}
                required
              />
            </Field>
          </div>

          <Field label="Instruksi pembayaran" htmlFor="bank-instructions">
            <Textarea
              id="bank-instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Transfer sesuai nominal invoice, cantumkan nomor invoice di berita transfer, lalu unggah/kirim bukti ke admin."
              maxLength={1000}
              required
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-4">
            <p className="text-[12.5px] text-[#52525B]">
              {paymentConfig?.updatedAt
                ? `Terakhir diubah ${formatDateTime(paymentConfig.updatedAt)}`
                : "Belum pernah disimpan."}
            </p>
            <Button type="submit" disabled={Boolean(busy)}>
              <Save size={15} aria-hidden="true" />
              {busy === "bank-save" ? "Menyimpan..." : "Simpan Rekening"}
            </Button>
          </div>
        </form>
      ) : (
        <Alert tone="info">
          Pengaturan rekening hanya dapat dilihat dan diubah Owner/Admin. Anda tetap dapat
          melihat invoice dan mengajukan bukti pembayaran.
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-[22px] bg-[#F4F4F5] p-2.5">
        {(
          [
            ["all", "Semua", invoices.length],
            ["unpaid", "Belum dibayar", counts.unpaid],
            ["awaiting_verification", "Menunggu verifikasi", counts.awaiting_verification],
            ["paid", "Lunas", counts.paid],
            ["void", "Dibatalkan", counts.void],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors",
              filter === key
                ? "bg-[#09090B] text-white"
                : "bg-white text-[#3F3F46] hover:bg-[#E2E8F0]"
            )}
          >
            {label}
            <span className="tabular-nums opacity-80">{count}</span>
          </button>
        ))}
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={18} aria-hidden="true" />}
          title="Belum ada invoice"
          description="Setujui penawaran di menu Penawaran lalu klik Buat Invoice untuk menerbitkan tagihan transfer bank manual."
          action={
            <Link
              href={`${base}/offers`}
              className="inline-flex h-10 items-center rounded-full bg-[#2563EB] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
            >
              Buka Penawaran
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={18} aria-hidden="true" />}
          title="Tidak ada invoice di filter ini"
          description="Ubah filter status untuk melihat invoice lainnya."
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((invoice, index) => {
            const bank = readBankSnapshot(invoice.bankSnapshot);
            const meta = STATUS_META[invoice.status] ?? {
              label: invoice.status,
              tone: "neutral" as const,
            };
            const isMist = index % 2 === 1;
            const busyFor = (kind: string) => busy === `${invoice.id}:${kind}`;
            const canSubmitPayment =
              canAct && (invoice.status === "unpaid" || invoice.status === "awaiting_verification");
            const canModerate =
              canManage && (invoice.status === "unpaid" || invoice.status === "awaiting_verification");
            return (
              <li key={invoice.id}>
                <article
                  className={cn(
                    "rounded-[22px] p-4 sm:p-5",
                    isMist ? "bg-[#F4F4F5]" : "bg-white shadow-[0_1px_0_rgba(9,9,11,0.05)]"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[13px] font-bold text-white">
                      {initials(invoice.offer.lead.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#09090B]">
                            {invoice.number}
                          </h2>
                          <p className="mt-0.5 truncate text-[12.5px] text-[#52525B]">
                            {invoice.offer.lead.name} · {invoice.offer.product.name} · terbit{" "}
                            {formatDate(invoice.issuedAt)}
                          </p>
                        </div>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-black/5 pt-3.5 sm:grid-cols-4">
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Nominal
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[15px] font-semibold text-[#09090B]">
                            {formatCurrency(invoice.amount, invoice.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Bank
                          </dt>
                          <dd className="mt-0.5 text-[13px] font-medium text-[#09090B]">
                            {bank.bankName ?? "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            No. rekening
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[13px] font-medium text-[#09090B]">
                            {bank.accountNumber ?? "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Atas nama
                          </dt>
                          <dd className="mt-0.5 text-[13px] font-medium text-[#09090B]">
                            {bank.accountHolder ?? "—"}
                          </dd>
                        </div>
                      </dl>

                      {bank.instructions ? (
                        <div className="mt-3 rounded-[14px] bg-white p-3 text-[12.5px] leading-relaxed text-[#374151] ring-1 ring-black/5">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-[#52525B] uppercase">
                            <Building2 size={12} aria-hidden="true" /> Instruksi pembayaran
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap">{bank.instructions}</p>
                        </div>
                      ) : null}

                      {invoice.paymentNote ? (
                        <div className="mt-3 rounded-[14px] bg-[#DBEAFE] p-3 text-[12.5px] leading-relaxed text-[#1E3A8A]">
                          <p className="font-semibold">Catatan bukti pembayaran</p>
                          <p className="mt-1 whitespace-pre-wrap">{invoice.paymentNote}</p>
                        </div>
                      ) : null}

                      {invoice.voidReason ? (
                        <div className="mt-3 rounded-[14px] bg-[#FEE2E2] p-3 text-[12.5px] leading-relaxed text-[#991B1B]">
                          <p className="font-semibold">Alasan pembatalan</p>
                          <p className="mt-1 whitespace-pre-wrap">{invoice.voidReason}</p>
                        </div>
                      ) : null}

                      {invoice.status === "paid" ? (
                        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-[#065F46]">
                          <CheckCircle2 size={14} aria-hidden="true" />
                          Diverifikasi {invoice.verifiedBy?.name ?? "Owner/Admin"} pada{" "}
                          {formatDateTime(invoice.paidAt)}
                        </p>
                      ) : null}

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/5 pt-3.5">
                        <button
                          type="button"
                          onClick={() => void copyInstructions(invoice)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#09090B] shadow-[0_1px_0_rgba(9,9,11,0.06)] transition-colors hover:bg-[#F1F4F6]"
                        >
                          <Copy size={13} aria-hidden="true" /> Salin instruksi
                        </button>
                        {canSubmitPayment ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              setModal({
                                kind: "payment",
                                invoice,
                                note: invoice.paymentNote ?? "",
                              })
                            }
                          >
                            <Send size={13} aria-hidden="true" />
                            {busyFor("payment")
                              ? "Mengirim..."
                              : invoice.paymentNote
                                ? "Perbarui bukti bayar"
                                : "Ajukan bukti bayar"}
                          </Button>
                        ) : null}
                        {canModerate ? (
                          <>
                            <Button
                              size="sm"
                              variant="dark"
                              disabled={Boolean(busy)}
                              onClick={() => setModal({ kind: "verify", invoice })}
                            >
                              <CheckCircle2 size={13} aria-hidden="true" />
                              {busyFor("verify") ? "Memverifikasi..." : "Verifikasi lunas"}
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={Boolean(busy)}
                              onClick={() => setModal({ kind: "void", invoice, reason: "" })}
                            >
                              <Ban size={13} aria-hidden="true" />
                              {busyFor("void") ? "Membatalkan..." : "Batalkan"}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(modal)}
        onClose={() => {
          if (!busy) setModal(null);
        }}
        title={
          modal?.kind === "payment"
            ? `Ajukan bukti bayar ${modal.invoice.number}`
            : modal?.kind === "verify"
              ? `Verifikasi lunas ${modal.invoice.number}`
              : modal?.kind === "void"
                ? `Batalkan invoice ${modal.invoice.number}`
                : "Invoice"
        }
        description={
          modal?.kind === "verify"
            ? "Tindakan ini menandai invoice lunas, penawaran lunas, dan lead menjadi Menang."
            : modal?.kind === "void"
              ? "Invoice yang dibatalkan tidak dapat ditandai lunas. Sertakan alasan untuk audit trail."
              : modal?.kind === "payment"
                ? `Nominal ${formatCurrency(modal.invoice.amount, modal.invoice.currency)}.`
                : undefined
        }
        footer={
          modal ? (
            <>
              <Button
                variant="secondary"
                disabled={Boolean(busy)}
                onClick={() => setModal(null)}
              >
                Batal
              </Button>
              <Button
                variant={modal.kind === "void" ? "danger" : "primary"}
                disabled={
                  Boolean(busy) ||
                  (modal.kind === "payment" && modal.note.trim().length < 3) ||
                  (modal.kind === "void" && modal.reason.trim().length < 3)
                }
                onClick={() => void submitModal()}
              >
                {busy
                  ? "Memproses..."
                  : modal.kind === "payment"
                    ? "Kirim bukti bayar"
                    : modal.kind === "verify"
                      ? "Ya, tandai lunas"
                      : "Ya, batalkan invoice"}
              </Button>
            </>
          ) : null
        }
      >
        {modal?.kind === "payment" ? (
          <Field
            label="Catatan bukti pembayaran"
            htmlFor="invoice-payment-note"
            hint="Sebutkan nama pengirim, bank asal, waktu transfer, atau nomor referensi (3–1000 karakter)."
          >
            <Textarea
              id="invoice-payment-note"
              rows={4}
              maxLength={1000}
              value={modal.note}
              onChange={(e) => setModal({ ...modal, note: e.target.value })}
              placeholder="Transfer dari BCA a.n. Budi, 27 Des 2026 pukul 10.15, ref 12345"
            />
          </Field>
        ) : null}
        {modal?.kind === "verify" ? (
          <div className="space-y-3 text-[13.5px] leading-relaxed text-[#3F3F46]">
            <p>
              Pastikan dana{" "}
              <strong className="tabular-nums">
                {formatCurrency(modal.invoice.amount, modal.invoice.currency)}
              </strong>{" "}
              untuk lead <strong>{modal.invoice.offer.lead.name}</strong> sudah diterima di
              rekening{" "}
              <strong>{readBankSnapshot(modal.invoice.bankSnapshot).bankName ?? "bank"}</strong>.
            </p>
            <Alert tone="warning">
              Verifikasi bersifat idempoten dan tercatat di AuditLog. Hanya lakukan setelah
              pembayaran benar-benar terkonfirmasi.
            </Alert>
          </div>
        ) : null}
        {modal?.kind === "void" ? (
          <Field label="Alasan pembatalan" htmlFor="invoice-void-reason">
            <Textarea
              id="invoice-void-reason"
              rows={3}
              maxLength={500}
              value={modal.reason}
              onChange={(e) => setModal({ ...modal, reason: e.target.value })}
              placeholder="Salah nominal / dibatalkan oleh pelanggan"
            />
          </Field>
        ) : null}
      </Modal>
    </div>
  );
}
