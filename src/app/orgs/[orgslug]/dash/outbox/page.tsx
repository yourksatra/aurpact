"use client";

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
    className: "bg-[#E5E9ED] text-[#4B5563]",
    dot: "bg-[#6B7280]",
  },
  approved: {
    label: "Disetujui",
    className: "bg-[#F8F000] text-[#1F242A]",
    dot: "bg-[#1F242A]",
  },
  sent: {
    label: "Terkirim",
    className: "bg-[#DDF2B5] text-[#2D4711]",
    dot: "bg-[#65A30D]",
  },
  rejected: {
    label: "Ditolak",
    className: "bg-[#FEE2E2] text-[#991B1B]",
    dot: "bg-[#B91C1C]",
  },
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
      if (action === "send") setNotice("Draf terkirim ke kanal mock dan tercatat sebagai pesan keluar.");
      if (action === "approve") setNotice("Draf disetujui dan siap dikirim.");
      if (action === "reject") setNotice("Draf ditolak dan tidak akan dikirim.");
      if (action === "edit") setNotice("Perubahan manual disimpan; draf kembali menunggu persetujuan.");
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
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
            Human-in-the-loop
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
            Approval Outbox
          </h1>
          <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-[#525A62]">
            Tinjau setiap balasan AI sebelum dikirim. Edit manual tercatat untuk mengukur
            kualitas draf dan menjaga harga tetap dalam guardrail.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="rounded-full bg-white px-4 py-2 text-[12px] font-medium text-[#525A62] shadow-[0_1px_0_rgba(15,20,25,0.06)]">
            Edit rate{" "}
            <span className="tabular-nums font-semibold text-[#1F242A]">{editRate.editRate}%</span>
            <span className="ml-1.5 text-[11px] text-[#6B7280]">
              ({editRate.editedCount} dari {drafts.filter((d) => d.aiBody !== null).length})
            </span>
          </div>
        </div>
      </header>

      <div className="rounded-[22px] bg-[#DDE3E8] p-2.5">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter status draf">
            {TABS.map((item) => {
              const active = tab === item.value;
              const count = item.value === "all" ? drafts.length : counts[item.value];
              return (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(item.value);
                    setSelected(new Set());
                  }}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors",
                    active
                      ? "bg-[#1F242A] text-white shadow-[0_2px_8px_rgba(15,20,25,0.16)]"
                      : "bg-white/70 text-[#3F4750] hover:bg-white"
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "tabular-nums rounded-full px-1.5 py-0.5 text-[11px] leading-none",
                      active ? "bg-[#F8F000] text-[#1F242A]" : "bg-[#DDE3E8] text-[#525A62]"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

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
                className="h-10 rounded-full border-transparent bg-white pr-3.5 pl-9 text-[13px] shadow-none focus:border-[#1F242A]"
              />
            </div>
            {canAct && selectableIds.length > 0 ? (
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#1F242A]">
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
                      ? "border-[#1F242A] bg-[#1F242A] text-white"
                      : "border-[#C8D0D8] bg-white text-transparent"
                  )}
                >
                  <Check size={12} aria-hidden="true" />
                </span>
                Pilih semua
              </label>
            ) : null}
          </div>
        </div>
      </div>

      {notice ? (
        <Alert tone="success" className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]">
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
        <div className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-full bg-[#1F242A] px-4 py-2.5 text-white shadow-[0_10px_30px_rgba(15,20,25,0.22)]">
          <span className="text-[13px] font-medium">
            <span className="tabular-nums font-semibold text-[#F8F000]">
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
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F8F000] px-4 text-[12px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200] disabled:opacity-50"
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
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#363D45] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#3E464F] disabled:opacity-50"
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
                <article
                  className={cn(
                    "group relative overflow-hidden rounded-[22px] p-4 pl-5 transition-shadow sm:p-5 sm:pl-6",
                    isMist
                      ? "bg-[#DDE3E8] hover:shadow-[0_10px_30px_rgba(31,36,42,0.10)]"
                      : "bg-white shadow-[0_1px_0_rgba(15,20,25,0.05)] hover:shadow-[0_10px_30px_rgba(31,36,42,0.10)]",
                    activeId === draft.id && "ring-2 ring-[#1F242A]"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F242A] text-[13px] font-bold text-white">
                      {initials(draft.lead.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                            {draft.lead.name}
                          </h2>
                          <p className="mt-0.5 truncate text-[12.5px] text-[#525A62]">
                            {draft.lead.contact}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          {draft.edited ? (
                            <span className="inline-flex items-center rounded-full bg-[#F8F000] px-2.5 py-1 text-[11px] font-semibold text-[#1F242A]">
                              Diedit manual
                            </span>
                          ) : null}
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                              meta.className
                            )}
                          >
                            <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} aria-hidden="true" />
                            {meta.label}
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 line-clamp-2 max-w-[82ch] text-[13.5px] leading-relaxed text-[#374151]">
                        {draft.body}
                      </p>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-black/5 pt-3.5 sm:grid-cols-4">
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Kanal
                          </dt>
                          <dd className="mt-0.5 text-[13px] font-medium text-[#1F242A]">
                            {channelLabel(draft.lead.channel)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Tahap
                          </dt>
                          <dd className="mt-0.5 text-[13px] font-medium text-[#1F242A]">
                            {PIPELINE_LABELS[draft.lead.pipeline] ?? draft.lead.pipeline}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Nilai
                          </dt>
                          <dd className="tabular-nums mt-0.5 text-[13px] font-medium text-[#1F242A]">
                            {draft.offer
                              ? formatCurrency(
                                  draft.offer.offeredPrice,
                                  draft.offer.product.currency
                                )
                              : "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                            Auditor
                          </dt>
                          <dd className="mt-0.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                draft.auditorPassed
                                  ? "bg-[#DDF2B5] text-[#2D4711]"
                                  : "bg-[#FEE2E2] text-[#991B1B]"
                              )}
                            >
                              {draft.auditorPassed ? "Lulus" : "Temuan"}
                            </span>
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => void openDetail(draft.id)}
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1F242A] underline decoration-black/20 underline-offset-4 hover:decoration-[#1F242A]"
                        >
                          <Eye size={14} aria-hidden="true" />
                          Tinjau draf
                          <span className="text-[11px] font-normal text-[#6B7280]">
                            · {formatDate(draft.updatedAt)}
                          </span>
                        </button>
                        {canSelect ? (
                          <button
                            type="button"
                            onClick={() => toggleSelected(draft.id)}
                            aria-label={
                              checked
                                ? `Batalkan pilihan ${draft.lead.name}`
                                : `Pilih draf ${draft.lead.name}`
                            }
                            aria-pressed={checked}
                            className={cn(
                              "flex h-8 w-8 items-center justify-center rounded-full border transition-colors",
                              checked
                                ? "border-[#1F242A] bg-[#1F242A] text-white"
                                : "border-[#C8D0D8] bg-white/60 text-transparent hover:border-[#1F242A]"
                            )}
                          >
                            <Check size={15} aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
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
                    className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
                    disabled={Boolean(acting)}
                    onClick={() => void runAction("approve")}
                  >
                    <Check size={15} aria-hidden="true" />
                    {acting === "approve" ? "Menyetujui…" : "Setujui"}
                  </Button>
                ) : null}
                {canAct && editing ? (
                  <Button
                    className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
                    disabled={Boolean(acting)}
                    onClick={() => void runAction("edit")}
                  >
                    {acting === "edit" ? "Menyimpan…" : "Simpan perubahan"}
                  </Button>
                ) : null}
                {canAct && !editing && activeDraft.status === "approved" ? (
                  <Button
                    className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
                    disabled={Boolean(acting)}
                    onClick={() => void runAction("send")}
                  >
                    <Send size={14} aria-hidden="true" />
                    {acting === "send" ? "Mengirim…" : "Kirim sekarang"}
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
                    ? "bg-[#DDF2B5] text-[#2D4711]"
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
                <span className="inline-flex rounded-full bg-[#E5E9ED] px-3 py-1 text-[12px] font-medium text-[#4B5563]">
                  Wajib tinjauan manusia
                </span>
              ) : null}
              {activeDraft.edited ? (
                <span className="inline-flex rounded-full bg-[#F8F000] px-3 py-1 text-[12px] font-semibold text-[#1F242A]">
                  Diedit manual
                </span>
              ) : null}
            </div>

            {editing ? (
              <div>
                <label
                  htmlFor="outbox-edit-body"
                  className="text-[12px] font-semibold tracking-[0.08em] text-[#525A62] uppercase"
                >
                  Sunting isi balasan
                </label>
                <Textarea
                  id="outbox-edit-body"
                  rows={6}
                  maxLength={8000}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="mt-2 rounded-[16px] border-[#C8D0D8] bg-white text-[14px] focus:border-[#1F242A]"
                />
                <p className="mt-1.5 text-[12px] text-[#525A62]">
                  Menyimpan perubahan mengembalikan status draf ke menunggu persetujuan.
                </p>
                {activeDraft.aiBody !== null ? (
                  <div className="mt-4 rounded-[16px] bg-[#F4F6F8] p-3.5">
                    <p className="text-[11px] font-semibold tracking-[0.08em] text-[#525A62] uppercase">
                      Draf asli AI
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed whitespace-pre-wrap text-[#4B5563]">
                      {activeDraft.aiBody}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <section className="rounded-[16px] bg-[#F4F6F8] p-4">
                    <h3 className="text-[11px] font-semibold tracking-[0.1em] text-[#525A62] uppercase">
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
                        ? "bg-[#F8F000]/20 ring-1 ring-[#1F242A]/10"
                        : "bg-white ring-1 ring-[#DDE3E8]"
                    )}
                  >
                    <h3 className="text-[11px] font-semibold tracking-[0.1em] text-[#525A62] uppercase">
                      Isi yang akan dikirim (body)
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed whitespace-pre-wrap text-[#1F242A]">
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
                  <p className="text-[12.5px] text-[#525A62]">
                    Fact &amp; Price Auditor tidak mencatat temuan pada draf ini.
                  </p>
                )}
              </>
            )}

            <dl className="grid grid-cols-2 gap-3 border-t border-[#E5E9ED] pt-4 text-[13px] sm:grid-cols-4">
              <div>
                <dt className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                  <CalendarDays size={12} aria-hidden="true" /> Dibuat
                </dt>
                <dd className="mt-0.5 font-medium text-[#1F242A]">
                  {formatDate(activeDraft.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6B7280]">Disetujui</dt>
                <dd className="mt-0.5 font-medium text-[#1F242A]">
                  {formatDate(activeDraft.approvedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6B7280]">Terkirim</dt>
                <dd className="mt-0.5 font-medium text-[#1F242A]">
                  {formatDate(activeDraft.sentAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6B7280]">Penawaran terkait</dt>
                <dd className="mt-0.5 font-medium text-[#1F242A]">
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
