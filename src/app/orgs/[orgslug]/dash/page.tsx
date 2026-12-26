"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Inbox,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, Spinner } from "@/components/ui";
import {
  ChannelDistributionCard,
  DarkActivityPanel,
  PipelineFunnelBar,
  StatusGaugeCard,
  type DarkActivityItem,
  type PipelineFunnelItem,
  type PipelineFunnelTone,
} from "@/components/ui-baru";
import { apiError, dashBasePath, formatCurrency, formatDate } from "@/lib/utils";

interface FunnelRow {
  key: string;
  label: string;
  count: number;
  pct: number;
}

interface ChannelRow {
  channel: string;
  count: number;
  pct: number;
}

interface ActivityRow {
  id: string;
  type: "message" | "draft" | "offer" | "note";
  status: string;
  createdAt: string;
  offeredPrice?: number;
  lead: { id: string; name: string; channel: string };
}

interface SummaryResponse {
  totalLeads: number;
  funnel: FunnelRow[];
  guardrailPassRate: number;
  guardrailChecks: number;
  channelDistribution: ChannelRow[];
  recentActivity: {
    items: ActivityRow[];
    shown: number;
    total: number;
  };
}

const TONES: PipelineFunnelTone[] = ["dark", "yellow", "hatched", "outline"];

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  email: "Email",
  ig: "Instagram",
  mock: "Web / Mock",
};

const DRAFT_STATUS: Record<string, { label: string; tone: "lime" | "yellow" | "neutral" | "danger" }> = {
  draft: { label: "Menunggu", tone: "neutral" },
  approved: { label: "Disetujui", tone: "yellow" },
  sent: { label: "Terkirim", tone: "lime" },
  rejected: { label: "Ditolak", tone: "danger" },
};

const OFFER_STATUS: Record<string, { label: string; tone: "lime" | "yellow" | "neutral" | "danger" }> = {
  paid: { label: "Lunas", tone: "lime" },
  approved: { label: "Disetujui", tone: "yellow" },
  pending: { label: "Menunggu", tone: "neutral" },
  expired: { label: "Kedaluwarsa", tone: "danger" },
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function channelLabel(channel: string) {
  return CHANNEL_LABELS[channel] ?? channel;
}

export default function DashOverviewPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  const router = useRouter();
  const base = dashBasePath(pathname, orgslug);
  const { session } = useAuth();

  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [currency, setCurrency] = useState("IDR");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const workspace =
    session?.workspaces.find((w) => w.slug === orgslug) ?? session?.currentWorkspace;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/summary`, { signal });
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat ringkasan."));
        const data = (await res.json()) as SummaryResponse;
        setSummary(data);

        try {
          const settingsRes = await apiFetch(`/api/orgs/${orgslug}/settings`, { signal });
          if (settingsRes.ok) {
            const settingsData = (await settingsRes.json()) as {
              settings?: { currency?: string };
            };
            if (settingsData.settings?.currency) {
              setCurrency(settingsData.settings.currency);
            }
          }
        } catch {
          // Currency fallback stays IDR when settings cannot be read.
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat ringkasan.");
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

  const funnelItems = useMemo<PipelineFunnelItem[]>(
    () =>
      (summary?.funnel ?? []).map((row, index) => ({
        key: row.key,
        label: row.label,
        count: row.count,
        pct: row.pct,
        tone: TONES[index % TONES.length],
      })),
    [summary]
  );

  const channels = useMemo(
    () =>
      (summary?.channelDistribution ?? []).map((row, index) => ({
        key: row.channel,
        label: channelLabel(row.channel),
        count: row.count,
        pct: row.pct,
        isTop: index === 0 && row.count > 0,
      })),
    [summary]
  );

  const topChannel = channels[0];

  const activityItems = useMemo<DarkActivityItem[]>(() => {
    const items = summary?.recentActivity.items ?? [];
    return items.map((item) => {
      const baseItem = {
        id: `${item.type}-${item.id}`,
        initials: initials(item.lead.name),
        title: item.lead.name,
        timestamp: formatDate(item.createdAt),
      };

      if (item.type === "message") {
        const inbound = item.status === "inbound";
        return {
          ...baseItem,
          subtitle: inbound ? "Pesan masuk" : "Pesan keluar",
          rightLabel: inbound ? "Masuk" : "Keluar",
          rightTone: inbound ? "lime" : "yellow",
        };
      }
      if (item.type === "draft") {
        const meta = DRAFT_STATUS[item.status] ?? { label: item.status, tone: "neutral" as const };
        return {
          ...baseItem,
          subtitle: "Draf AI",
          rightLabel: meta.label,
          rightTone: meta.tone,
        };
      }
      if (item.type === "offer") {
        const meta = OFFER_STATUS[item.status] ?? { label: item.status, tone: "neutral" as const };
        return {
          ...baseItem,
          subtitle: item.offeredPrice !== undefined
            ? `Penawaran · ${formatCurrency(item.offeredPrice, currency)}`
            : "Penawaran",
          rightLabel: meta.label,
          rightTone: meta.tone,
        };
      }
      return {
        ...baseItem,
        subtitle: "Catatan internal",
        rightLabel: "Catatan",
        rightTone: "neutral" as const,
      };
    });
  }, [summary, currency]);

  const totalLeads = summary?.totalLeads ?? 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
            Ringkasan workspace
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
            {workspace?.name ?? "Aurenco Core"}
          </h1>
          <p className="mt-1.5 max-w-[64ch] text-[14px] leading-relaxed text-[#525A62]">
            Pipeline leads, kesehatan guardrail, distribusi kanal, dan aktivitas terbaru
            workspace dalam satu layar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReload((n) => n + 1)}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#F1F4F6] disabled:opacity-50"
          >
            <RefreshCw size={14} aria-hidden="true" className={loading ? "animate-spin" : undefined} />
            Segarkan
          </button>
          <Link
            href={`${base}/simulator`}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F8F000] px-4 text-[13px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#EAE200]"
          >
            <MessageSquare size={15} aria-hidden="true" />
            Buka simulator
          </Link>
        </div>
      </header>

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

      {loading && !summary ? (
        <div className="py-16">
          <Spinner label="Memuat ringkasan workspace…" />
        </div>
      ) : summary ? (
        <>
          <section className="rounded-[22px] bg-white p-5 shadow-[0_1px_0_rgba(15,20,25,0.05)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                  Funnel pipeline
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#525A62]">
                  Klik tahap untuk melihat lead pada tahap tersebut.
                </p>
              </div>
              <span className="tabular-nums rounded-full bg-[#1F242A] px-3.5 py-1 text-[12px] font-semibold text-[#F8F000]">
                {totalLeads} lead
              </span>
            </div>

            {totalLeads === 0 ? (
              <div className="mt-4 flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[#C8D0D8] bg-[#DDE3E8]/60 px-5 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1F242A]">
                  <Inbox size={18} aria-hidden="true" />
                </span>
                <p className="mt-3 text-[14px] font-semibold text-[#1F242A]">
                  Pipeline masih kosong
                </p>
                <p className="mt-1 max-w-[46ch] text-[13px] leading-relaxed text-[#525A62]">
                  Tambahkan lead manual, impor CSV, atau jalankan simulator dengan opsi
                  simpan ke database untuk mengisi funnel.
                </p>
                <Link
                  href={`${base}/leads`}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-[#F8F000] px-4 text-[13px] font-semibold text-[#1F242A] transition-colors hover:bg-[#EAE200]"
                >
                  Kelola leads
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <PipelineFunnelBar
                className="mt-5 [&>div]:flex-wrap!"
                items={funnelItems}
                onSelect={(key) => router.push(`${base}/leads?pipeline=${encodeURIComponent(key)}`)}
              />
            )}

            <dl className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#E5E9ED] pt-4 sm:grid-cols-4">
              <div className="rounded-[16px] bg-[#DDE3E8] px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-[#525A62]">Total leads</dt>
                <dd className="tabular-nums mt-0.5 text-[18px] font-semibold text-[#1F242A]">
                  {summary.totalLeads}
                </dd>
              </div>
              <div className="rounded-[16px] bg-[#DDE3E8] px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-[#525A62]">Pemeriksaan auditor</dt>
                <dd className="tabular-nums mt-0.5 text-[18px] font-semibold text-[#1F242A]">
                  {summary.guardrailChecks}
                </dd>
              </div>
              <div className="rounded-[16px] bg-[#DDE3E8] px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-[#525A62]">Kanal aktif</dt>
                <dd className="tabular-nums mt-0.5 text-[18px] font-semibold text-[#1F242A]">
                  {channels.filter((c) => c.count > 0).length}
                </dd>
              </div>
              <div className="rounded-[16px] bg-[#DDE3E8] px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-[#525A62]">Aktivitas tercatat</dt>
                <dd className="tabular-nums mt-0.5 text-[18px] font-semibold text-[#1F242A]">
                  {summary.recentActivity.total}
                </dd>
              </div>
            </dl>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-4">
              <StatusGaugeCard
                className="h-full"
                title="Guardrail Health"
                valuePct={summary.guardrailPassRate}
                subtitle={`${summary.guardrailChecks} pemeriksaan Fact & Price Auditor`}
                footer={
                  <span>
                    Persentase draf AI yang lolos auditor tanpa temuan fakta atau harga.
                  </span>
                }
              />
            </div>

            <div className="min-w-0 lg:col-span-4">
              <ChannelDistributionCard
                className="h-full"
                title="Distribusi kanal"
                channels={
                  channels.length > 0
                    ? channels
                    : [{ key: "none", label: "Belum ada kanal", count: 0, pct: 0 }]
                }
                highlight={{
                  label: "Kanal teratas",
                  value: topChannel && topChannel.count > 0 ? topChannel.label : "—",
                  description:
                    topChannel && topChannel.count > 0
                      ? `${topChannel.count} dari ${totalLeads} leads (${topChannel.pct}%)`
                      : "Belum ada lead yang tercatat.",
                }}
              />
            </div>

            <div className="min-w-0 lg:col-span-4">
              <DarkActivityPanel
                className="h-full"
                title="Aktivitas terbaru"
                counter={`${summary.recentActivity.shown}/${summary.recentActivity.total}`}
                items={activityItems}
                onItemClick={(item) => {
                  const raw = item.id.replace(/^(message|draft|offer|note)-/, "");
                  const source = summary.recentActivity.items.find(
                    (row) => row.id === raw
                  );
                  if (source) {
                    router.push(
                      `${base}/leads?lead=${encodeURIComponent(source.lead.id)}`
                    );
                  }
                }}
              />
            </div>
          </div>

          <section className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-[#DDE3E8] px-5 py-4">
            <div>
              <h2 className="text-[14px] font-semibold text-[#1F242A]">
                Butuh tinjauan cepat?
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#525A62]">
                Draf AI menunggu persetujuan Anda di Approval Outbox.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`${base}/outbox`}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#2E343B] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#363D45]"
              >
                <Inbox size={14} aria-hidden="true" />
                Buka Outbox
              </Link>
              <Link
                href={`${base}/leads`}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#1F242A] transition-colors hover:bg-[#F1F4F6]"
              >
                Lihat pipeline
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
