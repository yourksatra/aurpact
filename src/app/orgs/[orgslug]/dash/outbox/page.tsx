"use client";

import { PillTabs, PillToolbar, RecordCard } from "@/components/ui-baru";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import {
  CalendarDays,
  Check,
  CheckCheck,
  Eye,
  Inbox,
  Pencil,
  Search,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, EmptyState, Input, Modal, Spinner, Textarea } from "@/components/ui";
import { apiError, cn, dashBasePath, formatCurrency, formatDate } from "@/lib/utils";

type DraftStatus = "draft" | "approved" | "sent" | "rejected";

interface OutboundJobRow {
  id: string;
  channelProvider: string;
  status: string;
  attempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  providerMessageId: string | null;
  requiresReconcile: boolean;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}

interface DraftRow {
  id: string;
  leadId: string;
  offerId: string | null;
  body: string;
  aiBody: string | null;
  stage: string;
  status: DraftStatus;
  auditorPassed: boolean;
  auditorNotes: string[];
  requiresHitl: boolean;
  approvedAt: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  edited: boolean;
  job: OutboundJobRow | null;
  lead: {
    id: string;
    name: string;
    contact: string;
    channel: string;
    stage: string;
    pipeline: string;
  };
  offer: {
    id: string;
    offeredPrice: number;
    discountPct: number;
    status: string;
    product: { name: string; currency: string };
  } | null;
}

const STATUS_META: Record<DraftStatus, { label: string; className: string; dot: string }> = {
  draft: {
    label: "Menunggu tinjauan",
    className: "bg-[#F1F5F9] text-[#3F3F46]",
    dot: "bg-[#6B7280]",
  },
  approved: {
    label: "Disetujui",
    className: "bg-[#2563EB] text-white",
    dot: "bg-[#09090B]",
  },
  sent: {
    label: "Terkirim",
    className: "bg-[#D1FAE5] text-[#065F46]",
    dot: "bg-[#10B981]",
  },
  rejected: {
    label: "Ditolak",
    className: "bg-[#FEE2E2] text-[#991B1B]",
    dot: "bg-[#B91C1C]",
  },
};

const JOB_STATUS_META: Record<string, { label: string; className: string }> = {
  queued: { label: "Antre", className: "bg-[#F1F5F9] text-[#3F3F46]" },
  paused_quiet_hours: { label: "Ditahan jam tenang", className: "bg-[#FEF3C7] text-[#92400E]" },
  paused_quota: { label: "Ditahan kuota habis", className: "bg-[#FEF3C7] text-[#92400E]" },
  processing: { label: "Sedang diproses", className: "bg-[#DBEAFE] text-[#1E40AF]" },
  sent: { label: "Terkirim ke provider", className: "bg-[#D1FAE5] text-[#065F46]" },
  failed: { label: "Gagal", className: "bg-[#FEE2E2] text-[#991B1B]" },
  canceled: { label: "Dibatalkan", className: "bg-[#FEE2E2] text-[#991B1B]" },
};

const PIPELINE_LABELS: Record<string, string> = {
  new: "Baru",
  contacted: "Dihubungi",
  qualifying: "Kualifikasi",
  negotiating: "Negosiasi",
  proposal_sent: "Penawaran dikirim",
  payment_pending: "Menunggu bayar",
  won: "Menang",
  lost: "Kalah",
};

const TABS: { value: DraftStatus | "all"; label: string }[] = [
  { value: "draft", label: "Menunggu" },
  { value: "approved", label: "Disetujui" },
  { value: "sent", label: "Terkirim" },
  { value: "rejected", label: "Ditolak" },
  { value: "all", label: "Semua" },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function channelLabel(channel: string) {
  if (channel === "whatsapp") return "WhatsApp";
  if (channel === "email") return "Email";
  if (channel === "ig") return "Instagram";
  if (channel === "mock") return "Mock";
  return channel;
}

export default function OutboxPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const canAct = Boolean(membership && membership.role !== "viewer");
  const canReconcile = membership?.role === "owner" || membership?.role === "admin";

  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [editRate, setEditRate] = useState({ editRate: 0, editedCount: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<DraftStatus | "all">("draft");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DraftRow | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState("");
  const [confirmReconcile, setConfirmReconcile] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/outbox`, { signal });
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat Outbox."));
        const data = (await res.json()) as {
          drafts: DraftRow[];
          editRate: number;
          editedCount: number;
        };
        setDrafts(data.drafts ?? []);
        setEditRate({ editRate: data.editRate ?? 0, editedCount: data.editedCount ?? 0 });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat Outbox.");
      } finally {
        setLoading(false);
      }
    },
    [orgslug]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reload]);

  const counts = useMemo(() => {
    const base: Record<DraftStatus, number> = { draft: 0, approved: 0, sent: 0, rejected: 0 };
    for (const draft of drafts) base[draft.status] = (base[draft.status] ?? 0) + 1;
    return base;
  }, [drafts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return drafts.filter((draft) => {
      if (tab !== "all" && draft.status !== tab) return false;
      if (!needle) return true;
      return (
        draft.lead.name.toLowerCase().includes(needle) ||
        draft.lead.contact.toLowerCase().includes(needle) ||
        draft.body.toLowerCase().includes(needle) ||
        (draft.offer?.product.name.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [drafts, query, tab]);

  const selectableIds = useMemo(() => {
    if (!canAct) return [];
    return filtered
      .filter((draft) =>
        tab === "draft" || tab === "all"
          ? draft.status === "draft"
          : draft.status === "draft" || draft.status === "approved"
      )
      .map((draft) => draft.id);
  }, [filtered, tab, canAct]);

  const pendingSelected = useMemo(
    () => filtered.filter((draft) => draft.status === "draft" && selected.has(draft.id)).map((d) => d.id),
    [filtered, selected]
  );
  const actionableSelected = useMemo(
    () =>
      filtered
        .filter((draft) => (draft.status === "draft" || draft.status === "approved") && selected.has(draft.id))
        .map((d) => d.id),
    [filtered, selected]
  );

  const activeDraft = detail ?? drafts.find((draft) => draft.id === activeId) ?? null;

  const openDetail = useCallback(
    async (id: string) => {
      setActiveId(id);
      setEditing(false);
      setActionError(null);
      setDetailError(null);
      setConfirmReconcile(false);
      const local = drafts.find((draft) => draft.id === id);
      if (local) {
        setDetail(local);
        setEditBody(local.body);
      } else {
        setDetail(null);
      }
      setDetailLoading(true);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/outbox/${id}`);
        if (!res.ok) {
          setDetailError(await apiError(res, "Gagal memuat draf."));
          return;
        }
        const data = (await res.json()) as { draft: DraftRow };
        setDetail(data.draft);
        setEditBody(data.draft.body);
      } catch {
        setDetailError("Tidak dapat terhubung ke server.");
      } finally {
        setDetailLoading(false);
      }
    },
    [drafts, orgslug]
  );

  function closeDetail() {
    if (acting) return;
    setActiveId(null);
    setDetail(null);
    setEditing(false);
    setActionError(null);
    setDetailError(null);
    setConfirmReconcile(false);
  }

  async function refreshAfterMutation() {
    const res = await apiFetch(`/api/orgs/${orgslug}/outbox`);
    if (res.ok) {
      const data = (await res.json()) as {
        drafts: DraftRow[];
        editRate: number;
        editedCount: number;
      };
      setDrafts(data.drafts ?? []);
      setEditRate({ editRate: data.editRate ?? 0, editedCount: data.editedCount ?? 0 });
      if (activeId) {
        const fresh = (data.drafts ?? []).find((draft) => draft.id === activeId) ?? null;
        setDetail(fresh);
        if (fresh) setEditBody(fresh.body);
      }
      return true;
    }
    setReload((n) => n + 1);
    return false;
  }

  async function runAction(action: "approve" | "reject" | "send" | "edit", body?: string) {
    if (!activeId || acting) return;
    setActionError(null);
    setActing(action);
    try {
      const payload =
        action === "edit" ? { action, body: (body ?? editBody).trim() } : { action };
      if (action === "edit" && !payload.body) {
        setActionError("Isi draf tidak boleh kosong.");
        return;
      }
      const res = await apiFetch(`/api/orgs/${orgslug}/outbox/${activeId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setActionError(await apiError(res, "Aksi draf gagal dijalankan."));
        return;
      }
      setEditing(false);
      setSelected((current) => {
        const next = new Set(current);
        next.delete(activeId);
        return next;
      });
      await refreshAfterMutation();
      if (action === "send")
        setNotice(
          "Draf masuk antrean pengiriman. Worker memproses sesuai pacing, jam tenang, dan kuota channel."
        );
      if (action === "approve") setNotice("Draf disetujui dan siap dikirim.");
      if (action === "reject") setNotice("Draf ditolak dan tidak akan dikirim.");
      if (action === "edit") setNotice("Perubahan manual disimpan; draf kembali menunggu persetujuan.");
    } catch {
      setActionError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setActing(null);
    }
  }

  async function retryJob(job: OutboundJobRow) {
    if (!activeId || acting) return;
    setActionError(null);
    setActing("retry");
    try {
      const res = await apiFetch(
        `/api/orgs/${orgslug}/outbox/jobs/${job.id}/retry`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            job.requiresReconcile ? { confirmNotDelivered: confirmReconcile } : {}
          ),
        }
      );
      if (!res.ok) {
        setActionError(await apiError(res, "Job gagal diantrekan ulang."));
        return;
      }
      setConfirmReconcile(false);
      await refreshAfterMutation();
      setNotice(
        job.requiresReconcile
          ? "Rekonsiliasi dikonfirmasi dan job diantrekan ulang."
          : "Job diantrekan ulang untuk diproses worker."
      );
    } catch {
      setActionError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setActing(null);
    }
  }

  async function runBulk(action: "approve" | "reject") {
    const ids = action === "approve" ? pendingSelected : actionableSelected;
    if (!ids.length || bulkBusy) return;
    setBulkBusy(true);
    setNotice(null);
    setLoadError(null);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/outbox/bulk`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ draftIds: ids, action }),
      });
      if (!res.ok) {
        setLoadError(await apiError(res, "Aksi massal gagal."));
        return;
      }
      const data = (await res.json()) as { updated: number };
      setSelected(new Set());
      setNotice(
        action === "approve"
          ? `${data.updated} draf disetujui sekaligus.`
          : `${data.updated} draf ditolak sekaligus.`
      );
      await refreshAfterMutation();
    } catch {
      setLoadError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBulkBusy(false);
    }
  }

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const allActionableChecked =
    selectableIds.length > 0 && pendingSelected.length === selectableIds.length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#52525B] uppercase">
            AI Integrated
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Approval Outbox
          </h1>
          <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-[#52525B]">
            Tinjau setiap balasan AI sebelum dikirim. Edit manual tercatat untuk mengukur
            kualitas draf dan menjaga harga tetap dalam guardrail.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="rounded-full bg-white px-4 py-2 text-[12px] font-medium text-[#52525B] shadow-[0_1px_0_rgba(9,9,11,0.06)]">
            Edit rate{" "}
            <span className="tabular-nums font-semibold text-[#09090B]">{editRate.editRate}%</span>
            <span className="ml-1.5 text-[11px] text-[#6B7280]">
              ({editRate.editedCount} dari {drafts.filter((d) => d.aiBody !== null).length})
            </span>
          </div>
        </div>
      </header>

      <div className="rounded-[22px] bg-[#F4F4F5] p-2.5">
        <PillToolbar left={(
          <PillTabs
            tabs={TABS.map(item => ({
              key: item.value, label: item.label,
              count: item.value === "all" ? drafts.length : counts[item.value],
            }))}
            activeKey={tab}
            onChange={key => {
              const choice = TABS.find(item => item.value === key);
              if (choice) {
                setTab(choice.value);
                setSelected(new Set());
              }
            }}
          />
        )} right={(
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1 lg:w-[230px]">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B7280]"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama, kontak, isi…"
                aria-label="Cari draf"
                className="h-10 rounded-full border-transparent bg-white pr-3.5 pl-9 text-[13px] shadow-none focus:border-[#09090B]"
              />
            </div>
            {canAct && selectableIds.length > 0 ? (
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#09090B]">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={allActionableChecked}
                  onChange={() => {
                    setSelected((current) => {
                      if (allActionableChecked) {
                        const next = new Set(current);
                        selectableIds.forEach((id) => next.delete(id));
                        return next;
                      }
                      return new Set([...current, ...selectableIds]);
                    });
                  }}
                />
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border transition-colors",
                    allActionableChecked
                      ? "border-[#09090B] bg-[#09090B] text-white"
                      : "border-[#E2E8F0] bg-white text-transparent"
                  )}
                >
                  <Check size={12} aria-hidden="true" />
                </span>
                Pilih semua
              </label>
            ) : null}
          </div>
        )} />
      </div>

      {notice ? (
        <Alert tone="success" className="rounded-[16px] border-transparent bg-[#D1FAE5] text-[#065F46]">
          {notice}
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

      {canAct && (pendingSelected.length > 0 || actionableSelected.length > 0) ? (
        <div className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-full bg-[#09090B] px-4 py-2.5 text-white shadow-[0_10px_30px_rgba(9,9,11,0.22)]">
          <span className="text-[13px] font-medium">
            <span className="tabular-nums font-semibold text-[#60A5FA]">
              {pendingSelected.length || actionableSelected.length}
            </span>{" "}
            draf dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {pendingSelected.length > 0 ? (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulk("approve")}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#2563EB] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                <CheckCheck size={14} aria-hidden="true" />
                Setujui {pendingSelected.length}
              </button>
            ) : null}
            {actionableSelected.length > 0 ? (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulk("reject")}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-50"
              >
                <X size={14} aria-hidden="true" />
                Tolak {actionableSelected.length}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="inline-flex h-9 items-center rounded-full px-3 text-[12px] font-medium text-[#CBD5E1] hover:text-white"
            >
              Batal
            </button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="py-16">
          <Spinner label="Memuat antrean Outbox…" />
        </div>
      ) : !loadError && filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox size={18} aria-hidden="true" />}
          title={drafts.length === 0 ? "Outbox masih kosong" : "Tidak ada draf di filter ini"}
          description={
            drafts.length === 0
              ? "Jalankan simulator dengan opsi simpan ke database atau kirim pesan simulasi dari detail lead untuk membuat draf yang perlu ditinjau."
              : "Ubah tab status atau hapus kata kunci pencarian untuk melihat draf lain."
          }
        />
      ) : !loadError ? (
        <ul className="space-y-3">
          {filtered.map((draft, index) => {
            const meta = STATUS_META[draft.status];
            const canSelect =
              canAct && (draft.status === "draft" || draft.status === "approved");
            const checked = selected.has(draft.id);
            const isMist = index % 2 === 1;
            return (
              <li key={draft.id}>
                <RecordCard
                  variant={isMist ? "mist" : "white"}
                  initials={initials(draft.lead.name)}
                  title={draft.lead.name}
                  subtitle={draft.lead.contact}
                  statusLabel={meta.label}
                  statusTone={draft.status === "rejected" ? "danger" : draft.status === "draft" ? "neutral" : "lime"}
                  meta={[
                    { label: "Kanal", value: channelLabel(draft.lead.channel) },
                    { label: "Tahap", value: PIPELINE_LABELS[draft.lead.pipeline] ?? draft.lead.pipeline },
                    { label: "Nilai", value: draft.offer ? formatCurrency(draft.offer.offeredPrice, draft.offer.product.currency) : "—" },
                  ]}
                  checked={checked}
                  onToggle={canSelect ? () => toggleSelected(draft.id) : undefined}
                  className={activeId === draft.id ? "ring-2 ring-[#09090B]" : undefined}
                  footerDate={formatDate(draft.updatedAt)}
                  actions={(
                    <button type="button" onClick={() => void openDetail(draft.id)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold underline underline-offset-4">
                      <Eye size={14} aria-hidden="true" /> Tinjau draf
                    </button>
                  )}
                >
                  <p className="mt-3 line-clamp-2 text-sm text-[#374151]">{draft.body}</p>
                  <p className="mt-2 text-xs text-[#52525B]">
                    {draft.auditorPassed ? "Auditor lulus" : "Ada temuan auditor"}
                    {draft.edited ? " · Diedit manual" : ""}
                  </p>
                  {draft.job ? (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#52525B]">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 font-semibold",
                          (JOB_STATUS_META[draft.job.status]?.className ??
                            "bg-[#F1F5F9] text-[#3F3F46]")
                        )}
                      >
                        Antrean: {JOB_STATUS_META[draft.job.status]?.label ?? draft.job.status}
                      </span>
                      <span>
                        {draft.job.channelProvider} · percobaan {draft.job.attempts}
                      </span>
                      {draft.job.requiresReconcile ? (
                        <span className="font-semibold text-[#991B1B]">
                          perlu rekonsiliasi
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {draft.job?.lastError && draft.job.status === "failed" ? (
                    <p className="mt-1.5 line-clamp-2 text-[12px] text-[#991B1B]">
                      {draft.job.lastError}
                    </p>
                  ) : null}
                </RecordCard>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal
        open={Boolean(activeDraft)}
        onClose={closeDetail}
        title={activeDraft ? `Tinjau draf untuk ${activeDraft.lead.name}` : "Tinjau draf"}
        description={
          activeDraft
            ? `${channelLabel(activeDraft.lead.channel)} · ${activeDraft.lead.contact}`
            : undefined
        }
        size="lg"
        footer={
          activeDraft ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeDraft.status === "draft" || activeDraft.status === "approved" ? (
                  <Button
                    variant="secondary"
                    className="rounded-full"
                    disabled={!canAct || Boolean(acting)}
                    onClick={() => {
                      setEditing((value) => !value);
                      setEditBody(activeDraft.body);
                      setActionError(null);
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    {editing ? "Batal edit" : "Edit"}
                  </Button>
                ) : null}
                {activeDraft.status === "draft" || activeDraft.status === "approved" ? (
                  <Button
                    variant="danger"
                    className="rounded-full"
                    disabled={!canAct || Boolean(acting)}
                    onClick={() => void runAction("reject")}
                  >
                    {acting === "reject" ? "Menolak…" : "Tolak"}
                  </Button>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canAct && !editing && activeDraft.status === "draft" ? (
                  <Button
                    className="rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:hover:bg-[#2563EB]"
                    disabled={Boolean(acting)}
                    onClick={() => void runAction("approve")}
                  >
                    <Check size={15} aria-hidden="true" />
                    {acting === "approve" ? "Menyetujui…" : "Setujui"}
                  </Button>
                ) : null}
                {canAct && editing ? (
                  <Button
                    className="rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:hover:bg-[#2563EB]"
                    disabled={Boolean(acting)}
                    onClick={() => void runAction("edit")}
                  >
                    {acting === "edit" ? "Menyimpan…" : "Simpan perubahan"}
                  </Button>
                ) : null}
                {canAct && !editing && activeDraft.status === "approved" && !activeDraft.job ? (
                  <Button
                    className="rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:hover:bg-[#2563EB]"
                    disabled={Boolean(acting)}
                    onClick={() => void runAction("send")}
                  >
                    <Send size={14} aria-hidden="true" />
                    {acting === "send" ? "Mengantrekan…" : "Kirim sekarang"}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null
        }
      >
        {!activeDraft && detailLoading ? (
          <div className="py-10">
            <Spinner label="Memuat draf…" />
          </div>
        ) : activeDraft ? (
          <div className="space-y-5">
            {detailError ? <Alert>{detailError}</Alert> : null}
            {actionError ? <Alert>{actionError}</Alert> : null}

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold",
                  STATUS_META[activeDraft.status].className
                )}
              >
                {STATUS_META[activeDraft.status].label}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold",
                  activeDraft.auditorPassed
                    ? "bg-[#D1FAE5] text-[#065F46]"
                    : "bg-[#FEE2E2] text-[#991B1B]"
                )}
              >
                {activeDraft.auditorPassed ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <ShieldAlert size={13} aria-hidden="true" />
                )}
                Auditor {activeDraft.auditorPassed ? "lulus" : "menemukan temuan"}
              </span>
              {activeDraft.requiresHitl ? (
                <span className="inline-flex rounded-full bg-[#F1F5F9] px-3 py-1 text-[12px] font-medium text-[#3F3F46]">
                  Wajib tinjauan manusia
                </span>
              ) : null}
              {activeDraft.edited ? (
                <span className="inline-flex rounded-full bg-[#2563EB] px-3 py-1 text-[12px] font-semibold text-white">
                  Diedit manual
                </span>
              ) : null}
            </div>

            {editing ? (
              <div>
                <label
                  htmlFor="outbox-edit-body"
                  className="text-[12px] font-semibold tracking-[0.08em] text-[#52525B] uppercase"
                >
                  Sunting isi balasan
                </label>
                <Textarea
                  id="outbox-edit-body"
                  rows={6}
                  maxLength={8000}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="mt-2 rounded-[16px] border-[#E2E8F0] bg-white text-[14px] focus:border-[#09090B]"
                />
                <p className="mt-1.5 text-[12px] text-[#52525B]">
                  Menyimpan perubahan mengembalikan status draf ke menunggu persetujuan.
                </p>
                {activeDraft.aiBody !== null ? (
                  <div className="mt-4 rounded-[16px] bg-[#F4F6F8] p-3.5">
                    <p className="text-[11px] font-semibold tracking-[0.08em] text-[#52525B] uppercase">
                      Draf asli AI
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed whitespace-pre-wrap text-[#3F3F46]">
                      {activeDraft.aiBody}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <section className="rounded-[16px] bg-[#F4F6F8] p-4">
                    <h3 className="text-[11px] font-semibold tracking-[0.1em] text-[#52525B] uppercase">
                      Draf asli AI (aiBody)
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed whitespace-pre-wrap text-[#374151]">
                      {activeDraft.aiBody ?? "— tidak ada versi asli —"}
                    </p>
                  </section>
                  <section
                    className={cn(
                      "rounded-[16px] p-4",
                      activeDraft.edited
                        ? "bg-[#DBEAFE] ring-1 ring-[#09090B]/10"
                        : "bg-white ring-1 ring-[#F4F4F5]"
                    )}
                  >
                    <h3 className="text-[11px] font-semibold tracking-[0.1em] text-[#52525B] uppercase">
                      Isi yang akan dikirim (body)
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed whitespace-pre-wrap text-[#09090B]">
                      {activeDraft.body}
                    </p>
                  </section>
                </div>

                {activeDraft.auditorNotes.length > 0 ? (
                  <section className="rounded-[16px] bg-[#FEE2E2] p-4 text-[#991B1B]">
                    <h3 className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                      Catatan Fact &amp; Price Auditor
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed">
                      {activeDraft.auditorNotes.map((note) => (
                        <li key={note} className="flex gap-2">
                          <span aria-hidden="true">•</span>
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : (
                  <p className="text-[12.5px] text-[#52525B]">
                    Fact &amp; Price Auditor tidak mencatat temuan pada draf ini.
                  </p>
                )}
              </>
            )}

            {activeDraft.job ? (
              <section className="rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold tracking-[0.1em] text-[#52525B] uppercase">
                    Status antrean pengiriman
                  </h3>
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold",
                      JOB_STATUS_META[activeDraft.job.status]?.className ??
                        "bg-[#F1F5F9] text-[#3F3F46]"
                    )}
                  >
                    {JOB_STATUS_META[activeDraft.job.status]?.label ??
                      activeDraft.job.status}
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">Provider</dt>
                    <dd className="mt-0.5 font-medium text-[#09090B]">
                      {activeDraft.job.channelProvider}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">Percobaan</dt>
                    <dd className="tabular-nums mt-0.5 font-medium text-[#09090B]">
                      {activeDraft.job.attempts}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">Jadwal berikutnya</dt>
                    <dd className="mt-0.5 font-medium text-[#09090B]">
                      {formatDate(activeDraft.job.nextAttemptAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">ID pesan provider</dt>
                    <dd className="mt-0.5 truncate font-medium text-[#09090B]">
                      {activeDraft.job.providerMessageId ?? "—"}
                    </dd>
                  </div>
                </dl>
                {activeDraft.job.lastError ? (
                  <p className="mt-3 rounded-[12px] bg-[#FEE2E2] px-3 py-2 text-[12px] leading-relaxed text-[#991B1B]">
                    {activeDraft.job.lastError}
                  </p>
                ) : null}
                {activeDraft.job.status === "failed" ? (
                  activeDraft.job.requiresReconcile ? (
                    <div className="mt-3 space-y-2">
                      <Alert tone="warning">
                        Hasil provider ambigu: pesan mungkin sudah diterima penerima.
                        Rekonsiliasi hanya dapat dilakukan Owner/Admin setelah memastikan
                        pesan <strong>belum</strong> terkirim.
                      </Alert>
                      {canReconcile ? (
                        <>
                          <label className="flex cursor-pointer items-start gap-2 text-[12.5px] leading-relaxed text-[#374151]">
                            <input
                              type="checkbox"
                              checked={confirmReconcile}
                              onChange={(e) => setConfirmReconcile(e.target.checked)}
                              disabled={Boolean(acting)}
                              className="mt-0.5 h-4 w-4 shrink-0 accent-[#09090B]"
                            />
                            Saya mengonfirmasi pesan belum diterima penerima dan boleh
                            diantrekan ulang.
                          </label>
                          <Button
                            size="sm"
                            variant="dark"
                            disabled={Boolean(acting) || !confirmReconcile}
                            onClick={() => void retryJob(activeDraft.job!)}
                          >
                            {acting === "retry"
                              ? "Mengantrekan ulang…"
                              : "Konfirmasi & antrekan ulang"}
                          </Button>
                        </>
                      ) : (
                        <p className="text-[12px] text-[#52525B]">
                          Minta Owner/Admin melakukan rekonsiliasi job ini.
                        </p>
                      )}
                    </div>
                  ) : canAct ? (
                    <div className="mt-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={Boolean(acting)}
                        onClick={() => void retryJob(activeDraft.job!)}
                      >
                        {acting === "retry"
                          ? "Mengantrekan ulang…"
                          : "Antrekan ulang job"}
                      </Button>
                    </div>
                  ) : null
                ) : null}
              </section>
            ) : activeDraft.status === "approved" ? (
              <p className="rounded-[16px] bg-[#F4F4F5] px-3.5 py-2.5 text-[12.5px] text-[#52525B]">
                Draf disetujui namun belum masuk antrean. Klik <strong>Kirim sekarang</strong>{" "}
                untuk mengantrekan pengiriman.
              </p>
            ) : null}

            <dl className="grid grid-cols-2 gap-3 border-t border-[#F1F5F9] pt-4 text-[13px] sm:grid-cols-4">
              <div>
                <dt className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                  <CalendarDays size={12} aria-hidden="true" /> Dibuat
                </dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">
                  {formatDate(activeDraft.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6B7280]">Disetujui</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">
                  {formatDate(activeDraft.approvedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6B7280]">Terkirim</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">
                  {formatDate(activeDraft.sentAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6B7280]">Penawaran terkait</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">
                  {activeDraft.offer
                    ? `${activeDraft.offer.product.name} · ${formatCurrency(
                        activeDraft.offer.offeredPrice,
                        activeDraft.offer.product.currency
                      )}`
                    : "—"}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
