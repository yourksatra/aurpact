"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import {
  Check,
  ChevronRight,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Filter,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  Send,
  StickyNote,
  Trash2,
  Upload,
  X,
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
  Textarea,
} from "@/components/ui";
import { apiError, cn, formatCurrency, formatDate } from "@/lib/utils";

const PIPELINE = [
  "new",
  "contacted",
  "qualifying",
  "negotiating",
  "proposal_sent",
  "payment_pending",
  "won",
  "lost",
] as const;

type PipelineStage = (typeof PIPELINE)[number];

const PIPELINE_LABELS: Record<PipelineStage, string> = {
  new: "Baru",
  contacted: "Dihubungi",
  qualifying: "Kualifikasi",
  negotiating: "Negosiasi",
  proposal_sent: "Penawaran dikirim",
  payment_pending: "Menunggu bayar",
  won: "Menang",
  lost: "Kalah",
};

const CONVERSATION_STAGES = [
  "intro",
  "qualify",
  "value",
  "needs",
  "solution",
  "objection",
  "close",
  "end",
] as const;

const CHANNELS = ["whatsapp", "email", "ig", "mock"] as const;

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  email: "Email",
  ig: "Instagram",
  mock: "Mock/Web",
};

const STAGE_TONES = ["solid", "yellow", "hatched", "outline"] as const;

interface LeadRow {
  id: string;
  name: string;
  contact: string;
  channel: string;
  stage: string;
  pipeline: PipelineStage;
  needsReply: boolean;
  lastIntent: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MessageRow {
  id: string;
  direction: "inbound" | "outbound";
  body: string;
  intent: string | null;
  stage: string | null;
  createdAt: string;
}

interface DraftRow {
  id: string;
  body: string;
  aiBody: string | null;
  stage: string;
  status: string;
  auditorPassed: boolean;
  auditorNotes: string[];
  requiresHitl: boolean;
  createdAt: string;
  updatedAt: string;
}

interface OfferRow {
  id: string;
  offeredPrice: number;
  discountPct: number;
  paymentUrl: string | null;
  status: string;
  createdAt: string;
  product: { id: string; name: string; currency: string };
}

interface NoteRow {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string } | null;
}

interface LeadDetail extends LeadRow {
  messages: MessageRow[];
  drafts: DraftRow[];
  offers: OfferRow[];
  notes: NoteRow[];
}

interface ProductOption {
  id: string;
  name: string;
  currency: string;
  basePrice: number;
  maxDiscountPct: number;
  active: boolean;
}

interface ImportResult {
  created: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function terminal(stage: string) {
  return stage === "won" || stage === "lost";
}

function pipelineTone(stage: string) {
  if (stage === "won")
    return "bg-[#DDF2B5] text-[#2D4711]";
  if (stage === "lost") return "bg-[#FEE2E2] text-[#991B1B]";
  if (stage === "payment_pending" || stage === "proposal_sent")
    return "bg-[#F8F000] text-[#1F242A]";
  if (stage === "new") return "bg-[#1F242A] text-white";
  return "bg-[#E5E9ED] text-[#4B5563]";
}

function draftStatusLabel(status: string) {
  if (status === "draft") return "Menunggu";
  if (status === "approved") return "Disetujui";
  if (status === "sent") return "Terkirim";
  if (status === "rejected") return "Ditolak";
  return status;
}

function FunnelBar({
  summary,
  total,
  active,
  onSelect,
}: {
  summary: Record<PipelineStage, number>;
  total: number;
  active: PipelineStage | "";
  onSelect: (stage: PipelineStage | "") => void;
}) {
  const barSegments = PIPELINE.filter((key) => summary[key] > 0);
  const tones: Record<(typeof STAGE_TONES)[number], string> = {
    solid: "bg-[#1F242A]",
    yellow: "bg-[#F8F000]",
    hatched:
      "bg-[repeating-linear-gradient(45deg,#5C636A_0px,#5C636A_4px,#DDE3E8_4px,#DDE3E8_8px)]",
    outline: "bg-[#FFFFFF] ring-1 ring-inset ring-[#C8D0D8]",
  };
  return (
    <section aria-label="Funnel pipeline" className="rounded-[22px] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1F242A]">
            Pipeline leads
          </h2>
          <p className="mt-0.5 text-[12px] text-[#525A62]">
            Klik tahap untuk memfilter daftar lead.
          </p>
        </div>
        <span className="tabular-nums rounded-full bg-[#DDE3E8] px-3 py-1 text-[12px] font-semibold text-[#1F242A]">
          {total} lead
        </span>
      </div>

      <div
        className="mt-4 flex h-9 w-full overflow-hidden rounded-full bg-[#DDE3E8]"
        aria-hidden="true"
      >
        {barSegments.length === 0 ? (
          <div className="flex h-full w-full items-center justify-center text-[11px] font-medium text-[#525A62]">
            Belum ada data pipeline
          </div>
        ) : (
          barSegments.map((key, index) => (
            <div
              key={key}
              title={`${PIPELINE_LABELS[key]}: ${summary[key]} lead`}
              style={{ width: `${Math.max((summary[key] / Math.max(total, 1)) * 100, 4)}%` }}
              className={cn(
                "h-full border-r border-white/60 last:border-r-0 transition-opacity",
                tones[STAGE_TONES[index % STAGE_TONES.length]]
              )}
            />
          ))
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PIPELINE.map((key, index) => {
          const selected = active === key;
          const count = summary[key] ?? 0;
          const pct = total ? Math.round((count / total) * 100) : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(selected ? "" : key)}
              aria-pressed={selected}
              className={cn(
                "group flex items-center justify-between gap-2 rounded-full border px-3 py-2 text-left transition-colors",
                selected
                  ? "border-[#1F242A] bg-[#1F242A] text-white"
                  : "border-transparent bg-[#F1F4F6] text-[#1F242A] hover:bg-[#E5E9ED]"
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-3 w-3 shrink-0 rounded-full",
                    selected
                      ? "bg-[#F8F000]"
                      : tones[STAGE_TONES[index % STAGE_TONES.length]] +
                          " ring-1 ring-black/5"
                  )}
                />
                <span className="truncate text-[12px] font-medium">
                  {PIPELINE_LABELS[key]}
                </span>
              </span>
              <span className="tabular-nums shrink-0 text-[11px] opacity-80">
                {count} · {pct}%
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function LeadsPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const role = membership?.role ?? "viewer";
  const canEdit = role !== "viewer";
  const canManageTerminal = role === "owner" || role === "admin";

  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [summary, setSummary] = useState<Record<PipelineStage, number>>(() => {
    const base = {} as Record<PipelineStage, number>;
    PIPELINE.forEach((key) => {
      base[key] = 0;
    });
    return base;
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [pipelineFilter, setPipelineFilter] = useState<PipelineStage | "">("");
  const [channelFilter, setChannelFilter] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"cards" | "table">("cards");
  const [notice, setNotice] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", contact: "", channel: "whatsapp" });
  const [addError, setAddError] = useState<string | null>(null);
  const [addSaving, setAddSaving] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState("name,contact,channel\n");
  const [importError, setImportError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeLeadId, setActiveLeadId] = useState<string | null>(null);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const pipelineParam = search.get("pipeline");
    if (pipelineParam && (PIPELINE as readonly string[]).includes(pipelineParam)) {
      setPipelineFilter(pipelineParam as PipelineStage);
    }
    const leadParam = search.get("lead");
    if (leadParam) setActiveLeadId(leadParam);
  }, []);

  const loadLeads = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const search = new URLSearchParams();
        if (pipelineFilter) search.set("pipeline", pipelineFilter);
        if (channelFilter) search.set("channel", channelFilter);
        if (query.trim()) search.set("q", query.trim());
        const qs = search.toString();
        const res = await apiFetch(
          `/api/orgs/${orgslug}/leads${qs ? `?${qs}` : ""}`,
          { signal }
        );
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat leads."));
        const data = (await res.json()) as {
          leads: LeadRow[];
          summary: Record<PipelineStage, number>;
        };
        setLeads(data.leads ?? []);
        setSummary(data.summary ?? summary);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat leads.");
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orgslug, pipelineFilter, channelFilter, query, reload]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadLeads(controller.signal);
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadLeads]);

  const totalLeads = useMemo(
    () => PIPELINE.reduce((sum, key) => sum + (summary[key] ?? 0), 0),
    [summary]
  );

  async function handleAddLead(e: FormEvent) {
    e.preventDefault();
    if (addSaving) return;
    setAddError(null);
    if (!addForm.name.trim() || !addForm.contact.trim()) {
      setAddError("Nama dan kontak wajib diisi.");
      return;
    }
    setAddSaving(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: addForm.name.trim(),
          contact: addForm.contact.trim(),
          channel: addForm.channel,
        }),
      });
      if (!res.ok) {
        setAddError(await apiError(res, "Gagal menambah lead."));
        return;
      }
      setAddOpen(false);
      setAddForm({ name: "", contact: "", channel: "whatsapp" });
      setNotice("Lead baru berhasil ditambahkan ke pipeline.");
      setReload((n) => n + 1);
    } catch {
      setAddError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setAddSaving(false);
    }
  }

  async function handleImport(e: FormEvent) {
    e.preventDefault();
    if (importBusy) return;
    setImportError(null);
    setImportResult(null);
    if (!csv.trim()) {
      setImportError("Tempel data CSV atau pilih berkas terlebih dahulu.");
      return;
    }
    setImportBusy(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads/import`, {
        method: "POST",
        headers: { "content-type": "text/csv" },
        body: csv,
      });
      if (!res.ok) {
        setImportError(await apiError(res, "Impor CSV gagal."));
        return;
      }
      const data = (await res.json()) as ImportResult;
      setImportResult(data);
      setNotice(
        `Impor selesai: ${data.created} lead dibuat, ${data.skipped} duplikat dilewati.`
      );
      setReload((n) => n + 1);
    } catch {
      setImportError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setImportBusy(false);
    }
  }

  async function handleCsvFile(file: File) {
    setImportError(null);
    setImportResult(null);
    if (file.size > 512_000) {
      setImportError("Berkas melebihi batas 512 KB.");
      return;
    }
    const text = await file.text();
    setCsv(text);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
            Pipeline &amp; Audit Trail
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
            Leads &amp; Pipeline
          </h1>
          <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-[#525A62]">
            Pantau prospek dari pesan pertama sampai menang atau kalah. Buka detail
            untuk membaca percakapan, draf, penawaran, dan catatan internal.
          </p>
        </div>
        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setImportResult(null);
                setImportOpen(true);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#F1F4F6]"
            >
              <Upload size={15} aria-hidden="true" />
              Impor CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setAddError(null);
                setAddOpen(true);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F8F000] px-4 text-[13px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#EAE200]"
            >
              <Plus size={16} aria-hidden="true" />
              Lead baru
            </button>
          </div>
        ) : null}
      </header>

      {notice ? (
        <Alert
          tone="success"
          className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]"
        >
          <div className="flex items-center justify-between gap-3">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup notifikasi"
              className="rounded-full p-1 hover:bg-black/5"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </Alert>
      ) : null}

      <FunnelBar
        summary={summary}
        total={totalLeads}
        active={pipelineFilter}
        onSelect={(stage) => setPipelineFilter(stage)}
      />

      <div className="flex flex-col gap-2.5 rounded-[22px] bg-[#DDE3E8] p-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[190px] flex-1">
            <Search
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B7280]"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau kontak…"
              aria-label="Cari lead"
              className="h-10 rounded-full border-transparent bg-white pr-3.5 pl-9 text-[13px] shadow-none focus:border-[#1F242A]"
            />
          </div>
          <div className="relative">
            <Filter
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B7280]"
            />
            <Select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              aria-label="Filter kanal"
              className="h-10 w-[155px] rounded-full border-transparent bg-white pr-8 pl-9 text-[13px] shadow-none focus:border-[#1F242A]"
            >
              <option value="">Semua kanal</option>
              {CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {CHANNEL_LABELS[channel]}
                </option>
              ))}
            </Select>
          </div>
          {pipelineFilter ? (
            <button
              type="button"
              onClick={() => setPipelineFilter("")}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1F242A] px-3.5 text-[12px] font-semibold text-white"
            >
              {PIPELINE_LABELS[pipelineFilter]}
              <X size={13} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-1 rounded-full bg-white p-1">
          <button
            type="button"
            onClick={() => setView("cards")}
            aria-pressed={view === "cards"}
            aria-label="Tampilan kartu"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors",
              view === "cards" ? "bg-[#1F242A] text-white" : "text-[#525A62] hover:bg-[#F1F4F6]"
            )}
          >
            <LayoutGrid size={14} aria-hidden="true" />
            Kartu
          </button>
          <button
            type="button"
            onClick={() => setView("table")}
            aria-pressed={view === "table"}
            aria-label="Tampilan tabel"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors",
              view === "table" ? "bg-[#1F242A] text-white" : "text-[#525A62] hover:bg-[#F1F4F6]"
            )}
          >
            <List size={14} aria-hidden="true" />
            Tabel
          </button>
        </div>
      </div>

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
          <Spinner label="Memuat pipeline…" />
        </div>
      ) : !loadError && leads.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={18} aria-hidden="true" />}
          title="Belum ada lead di filter ini"
          description="Tambahkan lead baru, impor CSV, atau jalankan simulator dengan opsi simpan ke database untuk mulai mengisi pipeline."
          action={
            canEdit ? (
              <Button
                className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200]"
                onClick={() => setAddOpen(true)}
              >
                <Plus size={16} aria-hidden="true" />
                Tambah lead
              </Button>
            ) : null
          }
        />
      ) : !loadError && view === "cards" ? (
        <ul className="space-y-3">
          {leads.map((lead, index) => (
            <li key={lead.id}>
              <article
                className={cn(
                  "rounded-[22px] p-4 transition-shadow hover:shadow-[0_10px_30px_rgba(31,36,42,0.10)] sm:p-5",
                  index % 2 === 1 ? "bg-[#DDE3E8]" : "bg-white"
                )}
              >
                <div className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F242A] text-[13px] font-bold text-white">
                    {initials(lead.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                          {lead.name}
                        </h2>
                        <p className="mt-0.5 truncate text-[12.5px] text-[#525A62]">
                          {lead.contact}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {lead.needsReply ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEE2E2] px-2.5 py-1 text-[11px] font-semibold text-[#991B1B]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" aria-hidden="true" />
                            Perlu dibalas
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold",
                            pipelineTone(lead.pipeline)
                          )}
                        >
                          {PIPELINE_LABELS[lead.pipeline] ?? lead.pipeline}
                        </span>
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-black/5 pt-3.5 sm:grid-cols-4">
                      <div>
                        <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                          Kanal
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-medium text-[#1F242A]">
                          {CHANNEL_LABELS[lead.channel] ?? lead.channel}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                          Tahap percakapan
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-medium text-[#1F242A]">
                          {lead.stage}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                          Intent terakhir
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-medium text-[#1F242A]">
                          {lead.lastIntent ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                          Diperbarui
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-medium text-[#1F242A]">
                          {formatDate(lead.updatedAt)}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveLeadId(lead.id)}
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1F242A] underline decoration-black/20 underline-offset-4 hover:decoration-[#1F242A]"
                      >
                        Buka audit trail
                        <ChevronRight size={14} aria-hidden="true" />
                      </button>
                      <span className="text-[11px] text-[#6B7280]">
                        Masuk {formatDate(lead.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : !loadError ? (
        <div className="overflow-x-auto rounded-[22px] bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left text-[13.5px]">
            <thead className="border-b border-[#E5E9ED] text-[11px] tracking-[0.08em] text-[#6B7280] uppercase">
              <tr>
                <th className="px-5 py-3 font-semibold">Lead</th>
                <th className="px-5 py-3 font-semibold">Kanal</th>
                <th className="px-5 py-3 font-semibold">Pipeline</th>
                <th className="px-5 py-3 font-semibold">Tahap</th>
                <th className="px-5 py-3 font-semibold">Intent</th>
                <th className="px-5 py-3 font-semibold">Diperbarui</th>
                <th className="px-5 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id} className="border-b border-[#F1F4F6] last:border-0">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-[#1F242A]">{lead.name}</p>
                    <p className="text-[12px] text-[#525A62]">{lead.contact}</p>
                  </td>
                  <td className="px-5 py-3.5 text-[#374151]">
                    {CHANNEL_LABELS[lead.channel] ?? lead.channel}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
                        pipelineTone(lead.pipeline)
                      )}
                    >
                      {PIPELINE_LABELS[lead.pipeline] ?? lead.pipeline}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-[#374151]">{lead.stage}</td>
                  <td className="px-5 py-3.5 text-[#374151]">{lead.lastIntent ?? "—"}</td>
                  <td className="px-5 py-3.5 text-[12px] text-[#525A62]">
                    {formatDate(lead.updatedAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setActiveLeadId(lead.id)}
                      className="rounded-full bg-[#DDE3E8] px-3 py-1.5 text-[12px] font-semibold text-[#1F242A] transition-colors hover:bg-[#D2DAE0]"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <Modal
        open={addOpen}
        onClose={() => {
          if (!addSaving) setAddOpen(false);
        }}
        title="Lead baru"
        description="Tambahkan prospek manual ke pipeline. Lead baru masuk ke tahap Baru."
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-full"
              onClick={() => setAddOpen(false)}
              disabled={addSaving}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="lead-add-form"
              className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
              disabled={addSaving}
            >
              {addSaving ? "Menyimpan…" : "Simpan lead"}
            </Button>
          </>
        }
      >
        <form id="lead-add-form" onSubmit={handleAddLead} className="space-y-4">
          {addError ? <Alert>{addError}</Alert> : null}
          <Field label="Nama prospek" htmlFor="lead-name">
            <Input
              id="lead-name"
              required
              maxLength={200}
              value={addForm.name}
              onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              placeholder="Budi Pratama"
            />
          </Field>
          <Field
            label="Kontak"
            htmlFor="lead-contact"
            hint="Nomor WhatsApp, email, atau handle Instagram."
          >
            <Input
              id="lead-contact"
              required
              maxLength={320}
              value={addForm.contact}
              onChange={(e) => setAddForm({ ...addForm, contact: e.target.value })}
              placeholder="6281234567001"
            />
          </Field>
          <Field label="Kanal" htmlFor="lead-channel">
            <Select
              id="lead-channel"
              value={addForm.channel}
              onChange={(e) => setAddForm({ ...addForm, channel: e.target.value })}
            >
              {CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {CHANNEL_LABELS[channel]}
                </option>
              ))}
            </Select>
          </Field>
        </form>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => {
          if (!importBusy) setImportOpen(false);
        }}
        title="Impor lead dari CSV"
        description="Gunakan kolom name, contact, dan opsional channel (whatsapp, email, ig, mock). Duplikat kontak dilewati otomatis."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-full"
              onClick={() => setImportOpen(false)}
              disabled={importBusy}
            >
              Tutup
            </Button>
            <Button
              type="submit"
              form="lead-import-form"
              className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
              disabled={importBusy}
            >
              <Upload size={15} aria-hidden="true" />
              {importBusy ? "Mengimpor…" : "Impor sekarang"}
            </Button>
          </>
        }
      >
        <form id="lead-import-form" onSubmit={handleImport} className="space-y-4">
          {importError ? <Alert>{importError}</Alert> : null}
          {importResult ? (
            <div className="rounded-[16px] bg-[#DDF2B5] p-4 text-[#2D4711]">
              <p className="flex items-center gap-2 text-[14px] font-semibold">
                <Check size={16} aria-hidden="true" />
                Impor selesai
              </p>
              <p className="tabular-nums mt-1 text-[13px]">
                {importResult.created} lead dibuat · {importResult.skipped} duplikat dilewati ·{" "}
                {importResult.errors.length} baris bermasalah
              </p>
              {importResult.errors.length > 0 ? (
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-[12px]">
                  {importResult.errors.map((error, i) => (
                    <li key={`${error.row}-${i}`}>
                      Baris {error.row}: {error.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-[16px] bg-[#F4F6F8] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[12.5px] font-medium text-[#1F242A]">
                <FileSpreadsheet size={15} aria-hidden="true" />
                Unggah berkas CSV (maks 512 KB, 500 baris)
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] hover:bg-[#F1F4F6]"
              >
                Pilih berkas
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleCsvFile(file);
                  e.target.value = "";
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => setCsv("name,contact,channel\n")}
              className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#525A62] underline underline-offset-4 hover:text-[#1F242A]"
            >
              <Download size={12} aria-hidden="true" />
              Isi template header
            </button>
          </div>

          <Field label="Data CSV" htmlFor="lead-csv">
            <Textarea
              id="lead-csv"
              rows={8}
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value);
                setImportResult(null);
              }}
              className="rounded-[16px] font-mono text-[12.5px]"
              placeholder={"name,contact,channel\nBudi Pratama,6281234567001,whatsapp\nSari,sari@contoh.id,email"}
            />
          </Field>
        </form>
      </Modal>

      {activeLeadId ? (
        <LeadDrawer
          orgslug={orgslug}
          leadId={activeLeadId}
          role={role}
          canEdit={canEdit}
          canManageTerminal={canManageTerminal}
          onClose={() => setActiveLeadId(null)}
          onChanged={() => setReload((n) => n + 1)}
        />
      ) : null}
    </div>
  );
}

function LeadDrawer({
  orgslug,
  leadId,
  role,
  canEdit,
  canManageTerminal,
  onClose,
  onChanged,
}: {
  orgslug: string;
  leadId: string;
  role: string;
  canEdit: boolean;
  canManageTerminal: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    contact: "",
    channel: "whatsapp",
    pipeline: "new" as PipelineStage,
    stage: "intro",
    needsReply: false,
  });

  const [noteBody, setNoteBody] = useState("");
  const [simMessage, setSimMessage] = useState("");
  const [simProductId, setSimProductId] = useState("");
  const [simDiscount, setSimDiscount] = useState(0);
  const [simResult, setSimResult] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads/${leadId}`);
      if (!res.ok) {
        setError(await apiError(res, "Gagal memuat detail lead."));
        return;
      }
      const data = (await res.json()) as { lead: LeadDetail };
      setLead(data.lead);
      setForm({
        name: data.lead.name,
        contact: data.lead.contact,
        channel: data.lead.channel,
        pipeline: data.lead.pipeline,
        stage: data.lead.stage,
        needsReply: data.lead.needsReply,
      });
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [leadId, orgslug]);

  useEffect(() => {
    setLoading(true);
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/products`);
        if (!res.ok) return;
        const data = (await res.json()) as { products: ProductOption[] };
        if (!active) return;
        const options = (data.products ?? []).filter((p) => p.active);
        setProducts(options);
        setSimProductId((current) =>
          options.some((p) => p.id === current) ? current : (options[0]?.id ?? "")
        );
      } catch {
        // Product list is optional context for the simulated inbound form.
      }
    })();
    return () => {
      active = false;
    };
  }, [orgslug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [busy, onClose]);

  const selectedProduct = products.find((p) => p.id === simProductId);
  const pipelineLocked =
    !canManageTerminal &&
    lead !== null &&
    (terminal(lead.pipeline) || terminal(form.pipeline));
  const pipelineOptions = PIPELINE.filter((stage) => {
    if (canManageTerminal) return true;
    if (lead && stage === lead.pipeline) return true;
    if (terminal(stage)) return false;
    if (lead && terminal(lead.pipeline)) return false;
    return true;
  });

  async function saveLead(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || busy || !lead) return;
    setError(null);
    setNotice(null);
    setBusy("save");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads/${leadId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        setError(await apiError(res, "Gagal memperbarui lead."));
        return;
      }
      setNotice("Perubahan lead disimpan.");
      await loadDetail();
      onChanged();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || busy || !noteBody.trim()) return;
    setError(null);
    setNotice(null);
    setBusy("note");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads/${leadId}/notes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: noteBody.trim() }),
      });
      if (!res.ok) {
        setError(await apiError(res, "Gagal menyimpan catatan."));
        return;
      }
      setNoteBody("");
      setNotice("Catatan internal ditambahkan.");
      await loadDetail();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function simulateInbound(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || busy || !simMessage.trim()) return;
    setError(null);
    setNotice(null);
    setSimResult(null);
    setBusy("simulate");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads/${leadId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: simMessage.trim(),
          productId: simProductId || undefined,
          requestedDiscountPct: simDiscount,
        }),
      });
      if (!res.ok) {
        setError(await apiError(res, "Simulasi pesan gagal."));
        return;
      }
      const data = (await res.json()) as {
        draft?: { id: string };
        offer?: { id: string } | null;
        audit?: { passed: boolean };
      };
      setSimMessage("");
      setSimDiscount(0);
      setSimResult(
        `Balasan AI dibuat (${data.audit?.passed ? "auditor lulus" : "auditor mencatat temuan"})${
          data.offer ? " dan penawaran baru dibuat" : ""
        }. Draf masuk ke Approval Outbox.`
      );
      setNotice("Pesan masuk tersimulasi dan draf baru tersimpan.");
      await loadDetail();
      onChanged();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteLead() {
    if (!canEdit || busy) return;
    setDeleteError(null);
    setBusy("delete");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/leads/${leadId}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 204) {
        setDeleteError(await apiError(res, "Gagal menghapus lead."));
        return;
      }
      onChanged();
      onClose();
    } catch {
      setDeleteError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1F242A]/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Detail lead dan audit trail"
        className="flex h-full w-full max-w-[660px] flex-col bg-[#DDE3E8] shadow-[-24px_0_60px_rgba(15,20,25,0.25)] sm:rounded-l-[28px]"
      >
        <header className="flex items-start justify-between gap-4 bg-[#2E343B] px-5 py-5 text-white sm:rounded-tl-[28px] sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F8F000] text-[14px] font-bold text-[#1F242A]">
              {initials(lead?.name ?? "…")}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[#CBD5E1] uppercase">
                Audit trail lead
              </p>
              <h2 className="mt-0.5 truncate text-[19px] font-semibold tracking-[-0.02em]">
                {lead?.name ?? "Memuat…"}
              </h2>
              <p className="mt-0.5 truncate text-[12.5px] text-[#CBD5E1]">
                {lead?.contact ?? ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="Tutup detail lead"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#363D45] text-white transition-colors hover:bg-[#3E464F] disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {notice ? (
            <Alert
              tone="success"
              className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]"
            >
              {notice}
            </Alert>
          ) : null}
          {error ? <Alert className="rounded-[16px]">{error}</Alert> : null}

          {loading ? (
            <div className="py-14">
              <Spinner label="Memuat audit trail…" />
            </div>
          ) : lead ? (
            <>
              <section className="rounded-[22px] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#1F242A]">Status &amp; profil</h3>
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      pipelineTone(lead.pipeline)
                    )}
                  >
                    {PIPELINE_LABELS[lead.pipeline] ?? lead.pipeline}
                  </span>
                </div>
                <form onSubmit={saveLead} className="mt-4 space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Nama" htmlFor="detail-name">
                      <Input
                        id="detail-name"
                        value={form.name}
                        maxLength={200}
                        disabled={!canEdit}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        required
                      />
                    </Field>
                    <Field label="Kontak" htmlFor="detail-contact">
                      <Input
                        id="detail-contact"
                        value={form.contact}
                        maxLength={320}
                        disabled={!canEdit}
                        onChange={(e) => setForm({ ...form, contact: e.target.value })}
                        required
                      />
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Kanal" htmlFor="detail-channel">
                      <Select
                        id="detail-channel"
                        value={form.channel}
                        disabled={!canEdit}
                        onChange={(e) => setForm({ ...form, channel: e.target.value })}
                      >
                        {CHANNELS.map((channel) => (
                          <option key={channel} value={channel}>
                            {CHANNEL_LABELS[channel]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Pipeline" htmlFor="detail-pipeline">
                      <Select
                        id="detail-pipeline"
                        value={form.pipeline}
                        disabled={!canEdit || pipelineLocked}
                        onChange={(e) =>
                          setForm({ ...form, pipeline: e.target.value as PipelineStage })
                        }
                      >
                        {pipelineOptions.map((stage) => (
                          <option key={stage} value={stage}>
                            {PIPELINE_LABELS[stage]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Tahap" htmlFor="detail-stage">
                      <Select
                        id="detail-stage"
                        value={form.stage}
                        disabled={!canEdit}
                        onChange={(e) => setForm({ ...form, stage: e.target.value })}
                      >
                        {CONVERSATION_STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  {!canManageTerminal ? (
                    <p className="rounded-[14px] bg-[#F4F6F8] px-3 py-2 text-[12px] leading-relaxed text-[#525A62]">
                      Peran {role} hanya dapat memindahkan pipeline antar-tahap aktif.
                      Status Menang/Kalah dikunci untuk Owner atau Admin (atau lewat webhook
                      pembayaran).
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E9ED] pt-3.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[#374151]">
                      <input
                        type="checkbox"
                        checked={form.needsReply}
                        disabled={!canEdit}
                        onChange={(e) =>
                          setForm({ ...form, needsReply: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#1F242A]"
                      />
                      Prospek perlu dibalas
                    </label>
                    {canEdit ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteOpen(true);
                          }}
                          disabled={Boolean(busy)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FEE2E2] px-3.5 text-[12px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FED7D7] disabled:opacity-50"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Hapus
                        </button>
                        <button
                          type="submit"
                          disabled={Boolean(busy)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F8F000] px-4 text-[12px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200] disabled:opacity-50"
                        >
                          {busy === "save" ? "Menyimpan…" : "Simpan perubahan"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </form>
              </section>

              <section className="rounded-[22px] bg-[#2E343B] p-4 text-white sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                    <MessageSquare size={15} aria-hidden="true" />
                    Percakapan
                  </h3>
                  <span className="tabular-nums rounded-full bg-[#363D45] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1]">
                    {lead.messages.length} pesan
                  </span>
                </div>
                {lead.messages.length === 0 ? (
                  <p className="mt-3 text-[13px] text-[#CBD5E1]">
                    Belum ada pesan tercatat untuk lead ini.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-3">
                    {lead.messages.map((message) => (
                      <li
                        key={message.id}
                        className={cn(
                          "rounded-[16px] p-3.5",
                          message.direction === "inbound"
                            ? "bg-[#363D45]"
                            : "bg-[#F8F000] text-[#1F242A]"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold tracking-[0.06em] uppercase">
                            {message.direction === "inbound" ? "Prospek" : "Kita"}
                            {message.intent ? ` · ${message.intent}` : ""}
                          </span>
                          <span className={message.direction === "inbound" ? "text-[#CBD5E1]" : "text-[#4B5563]"}>
                            {formatDate(message.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13px] leading-relaxed whitespace-pre-wrap">
                          {message.body}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}

                {canEdit ? (
                  <form onSubmit={simulateInbound} className="mt-4 rounded-[16px] bg-[#363D45] p-3.5">
                    <p className="text-[12px] font-semibold tracking-[0.08em] text-[#CBD5E1] uppercase">
                      Simulasi pesan masuk
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#CBD5E1]">
                      Memicu klasifikasi intent, guardrail harga, auditor fakta, dan draf
                      baru di Outbox.
                    </p>
                    {products.length === 0 ? (
                      <p className="mt-2 rounded-[12px] bg-[#2E343B] px-3 py-2 text-[12px] text-[#CBD5E1]">
                        Tambahkan produk aktif terlebih dahulu agar pesan bisa diproses.
                      </p>
                    ) : (
                      <>
                        <textarea
                          value={simMessage}
                          onChange={(e) => setSimMessage(e.target.value)}
                          rows={3}
                          maxLength={8000}
                          placeholder="Contoh: Bisa diskon 10%? Kalau cocok saya ambil."
                          className="mt-3 w-full rounded-[14px] border border-white/10 bg-[#2E343B] px-3 py-2.5 text-[13px] text-white placeholder:text-[#9CA3AF] focus:border-[#F8F000] focus:outline-none"
                        />
                        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-[1fr_auto]">
                          <select
                            value={simProductId}
                            onChange={(e) => setSimProductId(e.target.value)}
                            aria-label="Produk untuk simulasi"
                            className="h-9 rounded-full border border-white/10 bg-[#2E343B] px-3 text-[12.5px] text-white focus:border-[#F8F000] focus:outline-none"
                          >
                            {products.map((product) => (
                              <option key={product.id} value={product.id}>
                                {product.name}
                              </option>
                            ))}
                          </select>
                          <label className="flex items-center gap-2 text-[12px] text-[#CBD5E1]">
                            Diskon
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={simDiscount}
                              onChange={(e) => setSimDiscount(Number(e.target.value))}
                              className="tabular-nums h-9 w-[70px] rounded-full border border-white/10 bg-[#2E343B] px-3 text-[12.5px] text-white focus:border-[#F8F000] focus:outline-none"
                            />
                            %
                          </label>
                        </div>
                        <button
                          type="submit"
                          disabled={Boolean(busy) || !simMessage.trim()}
                          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F8F000] px-4 text-[12px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200] disabled:opacity-50"
                        >
                          <Send size={13} aria-hidden="true" />
                          {busy === "simulate" ? "Memproses…" : "Kirim pesan simulasi"}
                        </button>
                        {simResult ? (
                          <p className="mt-2 rounded-[12px] bg-[#DDF2B5] px-3 py-2 text-[12px] text-[#2D4711]">
                            {simResult}
                          </p>
                        ) : null}
                      </>
                    )}
                  </form>
                ) : null}
              </section>

              <section className="rounded-[22px] bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#1F242A]">Draf &amp; penawaran</h3>
                  <span className="tabular-nums text-[11px] text-[#6B7280]">
                    {lead.drafts.length} draf · {lead.offers.length} penawaran
                  </span>
                </div>
                {lead.drafts.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {lead.drafts.map((draft) => (
                      <li key={draft.id} className="rounded-[14px] bg-[#F4F6F8] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="rounded-full bg-[#E5E9ED] px-2 py-0.5 font-semibold text-[#4B5563]">
                            {draftStatusLabel(draft.status)}
                          </span>
                          <span className="text-[#6B7280]">{formatDate(draft.createdAt)}</span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-[#374151]">
                          {draft.body}
                        </p>
                        {draft.aiBody !== null && draft.aiBody !== draft.body ? (
                          <p className="mt-1 text-[11px] font-semibold text-[#1F242A]">
                            Diedit manual
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[12.5px] text-[#525A62]">Belum ada draf AI.</p>
                )}

                {lead.offers.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {lead.offers.map((offer) => (
                      <li
                        key={offer.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#DDE3E8] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-[#1F242A]">
                            {offer.product.name}
                          </p>
                          <p className="tabular-nums mt-0.5 text-[11px] text-[#525A62]">
                            {formatCurrency(offer.offeredPrice, offer.product.currency)} · diskon{" "}
                            {offer.discountPct}%
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {offer.paymentUrl ? (
                            <a
                              href={offer.paymentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11.5px] font-semibold text-[#1F242A] underline underline-offset-4"
                            >
                              Link bayar
                            </a>
                          ) : null}
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              offer.status === "paid"
                                ? "bg-[#DDF2B5] text-[#2D4711]"
                                : offer.status === "approved"
                                  ? "bg-[#F8F000] text-[#1F242A]"
                                  : "bg-white text-[#4B5563]"
                            )}
                          >
                            {offer.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>

              <section className="rounded-[22px] bg-white p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-[14px] font-semibold text-[#1F242A]">
                  <StickyNote size={15} aria-hidden="true" />
                  Catatan internal
                  <span className="tabular-nums text-[11px] font-normal text-[#6B7280]">
                    ({lead.notes.length})
                  </span>
                </h3>
                {canEdit ? (
                  <form onSubmit={addNote} className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Textarea
                      rows={2}
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      maxLength={8000}
                      placeholder="Tulis catatan untuk tim…"
                      aria-label="Catatan internal baru"
                      className="min-h-[44px] flex-1 rounded-[14px] text-[13px]"
                    />
                    <button
                      type="submit"
                      disabled={Boolean(busy) || !noteBody.trim()}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1F242A] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#363D45] disabled:opacity-50"
                    >
                      {busy === "note" ? "Menyimpan…" : "Tambah catatan"}
                    </button>
                  </form>
                ) : null}
                {lead.notes.length === 0 ? (
                  <p className="mt-3 text-[12.5px] text-[#525A62]">Belum ada catatan internal.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {lead.notes.map((note) => (
                      <li key={note.id} className="rounded-[14px] bg-[#F4F6F8] p-3">
                        <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#374151]">
                          {note.body}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#6B7280]">
                          {note.author?.name ?? "Sistem"} · {formatDate(note.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </aside>

      <Modal
        open={deleteOpen}
        onClose={() => {
          if (busy !== "delete") setDeleteOpen(false);
        }}
        title="Hapus lead ini?"
        description={
          lead
            ? `"${lead.name}" beserta pesan, draf, penawaran, dan catatannya akan dihapus permanen.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-full"
              onClick={() => setDeleteOpen(false)}
              disabled={busy === "delete"}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              className="rounded-full"
              onClick={() => void deleteLead()}
              disabled={busy === "delete"}
            >
              {busy === "delete" ? "Menghapus…" : "Hapus lead"}
            </Button>
          </>
        }
      >
        {deleteError ? <Alert>{deleteError}</Alert> : null}
      </Modal>
    </div>
  );
}
