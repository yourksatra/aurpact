"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  MessageCircle,
  Play,
  Save,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Field,
  Input,
  PasswordInput,
  Select,
  Spinner,
} from "@/components/ui";
import { apiError, formatDate } from "@/lib/utils";

type ChannelKey = "gmail-smtp" | "fonnte";

interface ChannelSettings {
  providerKey: ChannelKey;
  publicConfig: Record<string, unknown>;
  enabled: boolean;
  isDefault: boolean;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastError: string | null;
  updatedAt: string;
  secretConfigured: boolean;
  webhookSecretConfigured: boolean;
}

interface QuotaSnapshot {
  period: string;
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
}

interface ProviderMeta {
  label: string;
  channel: string;
  description: string;
}

interface SettingsPayload {
  channels: ChannelSettings[];
  quotas: { fonnte: QuotaSnapshot };
  providers: { channels: Record<string, ProviderMeta> };
  webhooks: { fonnte: string };
}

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

function publicString(config: Record<string, unknown> | undefined, key: string, fallback = "") {
  const value = config?.[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : fallback;
}

export default function ChannelsPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const role = membership?.role ?? "viewer";
  const canEdit = role === "owner" || role === "admin";

  const [payload, setPayload] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  const [gmailPort, setGmailPort] = useState("465");
  const [gmailSenderName, setGmailSenderName] = useState("");
  const [gmailSenderAddress, setGmailSenderAddress] = useState("");
  const [gmailPassword, setGmailPassword] = useState("");
  const [gmailTestTarget, setGmailTestTarget] = useState("");

  const [fonnteToken, setFonnteToken] = useState("");
  const [fonnteWebhookSecret, setFonnteWebhookSecret] = useState("");
  const [fonnteTestTarget, setFonnteTestTarget] = useState("");

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const applyPayload = useCallback((data: SettingsPayload) => {
    setPayload(data);
    const gmail = data.channels.find((item) => item.providerKey === "gmail-smtp");
    if (gmail) {
      setGmailPort(publicString(gmail.publicConfig, "port", "465"));
      setGmailSenderName(publicString(gmail.publicConfig, "senderName"));
      setGmailSenderAddress(publicString(gmail.publicConfig, "senderAddress"));
    } else {
      setGmailPort("465");
      setGmailSenderName("");
      setGmailSenderAddress("");
    }
  }, []);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/settings/integrations`, { signal });
        if (!res.ok) {
          throw new Error(await apiError(res, "Gagal memuat pengaturan channel."));
        }
        const data = (await res.json()) as SettingsPayload;
        applyPayload(data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(
          err instanceof Error ? err.message : "Gagal memuat pengaturan channel."
        );
      } finally {
        setLoading(false);
      }
    },
    [applyPayload, orgslug]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const gmail = payload?.channels.find((item) => item.providerKey === "gmail-smtp") ?? null;
  const fonnte = payload?.channels.find((item) => item.providerKey === "fonnte") ?? null;
  const quota = payload?.quotas.fonnte ?? null;
  const gmailMeta = payload?.providers.channels["gmail-smtp"];
  const fonnteMeta = payload?.providers.channels.fonnte;
  const webhookUrl = payload
    ? `${origin}${payload.webhooks.fonnte}`
    : "";

  async function reloadSettings() {
    const res = await apiFetch(`/api/orgs/${orgslug}/settings/integrations`);
    if (!res.ok) return;
    applyPayload((await res.json()) as SettingsPayload);
  }

  async function saveGmail(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || busy) return;
    setError(null);
    setNotice(null);
    setBusy("gmail-save");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/settings/integrations`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          providerKey: "gmail-smtp",
          publicConfig: {
            port: Number(gmailPort),
            senderName: gmailSenderName.trim(),
            senderAddress: gmailSenderAddress.trim(),
          },
          ...(gmailPassword.trim() ? { secret: gmailPassword.trim() } : {}),
        }),
      });
      if (!res.ok) {
        setError(await apiError(res, "Gagal menyimpan konfigurasi Gmail SMTP."));
        return;
      }
      setGmailPassword("");
      await reloadSettings();
      setNotice("Konfigurasi Gmail SMTP tersimpan dan kredensial dienkripsi.");
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function saveFonnte(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || busy) return;
    setError(null);
    setNotice(null);
    setBusy("fonnte-save");
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/settings/integrations`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          providerKey: "fonnte",
          publicConfig: {},
          ...(fonnteToken.trim() ? { secret: fonnteToken.trim() } : {}),
          ...(fonnteWebhookSecret.trim()
            ? { webhookSecret: fonnteWebhookSecret.trim() }
            : {}),
        }),
      });
      if (!res.ok) {
        setError(await apiError(res, "Gagal menyimpan konfigurasi Fonnte."));
        return;
      }
      setFonnteToken("");
      setFonnteWebhookSecret("");
      await reloadSettings();
      setNotice("Konfigurasi Fonnte tersimpan dan kredensial dienkripsi.");
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function runAction(
    action: "test" | "enable" | "disable",
    providerKey: ChannelKey
  ) {
    if (!canEdit || busy) return;
    setError(null);
    setNotice(null);
    const key = `${providerKey}:${action}`;
    setBusy(key);
    try {
      const target =
        action !== "test"
          ? undefined
          : providerKey === "gmail-smtp"
            ? gmailTestTarget.trim() || undefined
            : fonnteTestTarget.trim();
      const res = await apiFetch(`/api/orgs/${orgslug}/settings/integrations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action,
          providerKey,
          ...(target ? { target } : {}),
        }),
      });
      if (!res.ok) {
        setError(await apiError(res, "Aksi channel gagal dijalankan."));
        await reloadSettings();
        return;
      }
      const data = (await res.json()) as { ok?: boolean; message?: string };
      await reloadSettings();
      if (action === "test") {
        setNotice(data.message || "Tes channel berhasil.");
      } else if (action === "enable") {
        setNotice(
          `${providerKey === "gmail-smtp" ? "Gmail SMTP" : "Fonnte"} diaktifkan untuk pengiriman.`
        );
      } else {
        setNotice(
          `${providerKey === "gmail-smtp" ? "Gmail SMTP" : "Fonnte"} dinonaktifkan.`
        );
      }
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function copyWebhookUrl() {
    if (!webhookUrl) return;
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setNotice("URL webhook Fonnte disalin. Tambahkan ?secret=<webhook secret> saat mendaftarkan di dashboard Fonnte.");
    } catch {
      setError("Browser menolak akses clipboard. Salin URL secara manual.");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-[22px] border border-[#E2E8F0] bg-white">
        <Spinner label="Memuat pengaturan channel..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#09090B]">
          Channel &amp; Integrasi
        </h1>
        <Alert tone="error">{loadError}</Alert>
        {!canEdit ? (
          <p className="text-[13px] text-[#52525B]">
            Hanya pemilik (Owner) atau Admin workspace yang dapat melihat dan mengubah
            kredensial channel.
          </p>
        ) : (
          <Button variant="secondary" onClick={() => void load()}>
            Muat ulang
          </Button>
        )}
      </div>
    );
  }

  if (!payload) return null;

  const quotaPct = quota ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0;
  const quotaLow = quota ? quota.remaining <= 50 : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#52525B] uppercase">
            Operasional live
          </p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Channel &amp; Integrasi
          </h1>
          <p className="mt-1.5 max-w-[68ch] text-[14px] leading-relaxed text-[#52525B]">
            Hanya provider yang adapter-nya tersedia yang ditampilkan: Gmail SMTP untuk
            email dan Fonnte untuk WhatsApp. Kredensial dienkripsi AES-256-GCM dan tidak
            pernah dikembalikan ke browser.
          </p>
        </div>
        <Badge tone="info">
          <ShieldCheck size={13} aria-hidden="true" /> Secret terenkripsi
        </Badge>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {!canEdit ? (
        <Alert tone="info">
          Peran Anda hanya dapat melihat status channel. Perubahan kredensial dan
          aktivasi memerlukan Owner atau Admin.
        </Alert>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <form
          onSubmit={saveGmail}
          className="flex flex-col gap-4 rounded-[22px] border border-[#E2E8F0] bg-white p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#09090B] text-white">
                  <KeyRound size={16} aria-hidden="true" />
                </span>
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#09090B]">
                  {gmailMeta?.label ?? "Gmail SMTP"}
                </h2>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[#52525B]">
                {gmailMeta?.description}
              </p>
            </div>
            <Badge tone={gmail?.enabled ? "lime" : "neutral"}>
              {gmail?.enabled ? "Aktif" : "Nonaktif"}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge tone={gmail?.secretConfigured ? "success" : "warning"}>
              {gmail?.secretConfigured ? "App Password tersimpan" : "App Password belum ada"}
            </Badge>
            {gmail?.lastTestedAt ? (
              <Badge tone={gmail.lastTestStatus === "ok" ? "success" : "danger"}>
                Tes terakhir: {gmail.lastTestStatus === "ok" ? "berhasil" : "gagal"}
              </Badge>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Port SMTP" htmlFor="gmail-port" hint="465 = TLS langsung, 587 = STARTTLS">
              <Select
                id="gmail-port"
                value={gmailPort}
                onChange={(e) => setGmailPort(e.target.value)}
                disabled={!canEdit}
              >
                <option value="465">465 — TLS</option>
                <option value="587">587 — STARTTLS</option>
              </Select>
            </Field>
            <Field label="Nama pengirim" htmlFor="gmail-sender-name">
              <Input
                id="gmail-sender-name"
                value={gmailSenderName}
                onChange={(e) => setGmailSenderName(e.target.value)}
                disabled={!canEdit}
                placeholder="Aurenco"
                maxLength={120}
                required
              />
            </Field>
          </div>

          <Field label="Alamat Gmail pengirim" htmlFor="gmail-sender-address">
            <Input
              id="gmail-sender-address"
              type="email"
              value={gmailSenderAddress}
              onChange={(e) => setGmailSenderAddress(e.target.value)}
              disabled={!canEdit}
              placeholder="nama@gmail.com"
              autoComplete="off"
              required
            />
          </Field>

          <Field
            label="Gmail App Password"
            htmlFor="gmail-password"
            hint={
              gmail?.secretConfigured
                ? "Tersimpan terenkripsi. Kosongkan jika tidak ingin mengganti. Gunakan App Password 16 karakter, bukan password akun."
                : "Wajib 16 karakter alfanumerik dari Google Account → Security → App passwords."
            }
          >
            <PasswordInput
              id="gmail-password"
              value={gmailPassword}
              onChange={(e) => setGmailPassword(e.target.value)}
              disabled={!canEdit}
              placeholder={gmail?.secretConfigured ? "Isi hanya untuk mengganti" : "16 karakter App Password"}
              autoComplete="new-password"
              maxLength={32}
            />
          </Field>

          <Field
            label="Email tujuan tes (opsional)"
            htmlFor="gmail-test-target"
            hint="Kosongkan untuk tes koneksi & autentikasi SMTP saja."
          >
            <Input
              id="gmail-test-target"
              type="email"
              value={gmailTestTarget}
              onChange={(e) => setGmailTestTarget(e.target.value)}
              disabled={!canEdit || !gmail?.secretConfigured}
              placeholder="anda@example.com"
            />
          </Field>

          {gmail?.lastError ? (
            <Alert tone="error" className="text-[12.5px]">
              Tes terakhir gagal: {gmail.lastError}
            </Alert>
          ) : null}

          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-4">
            <Button type="submit" disabled={!canEdit || Boolean(busy)}>
              <Save size={15} aria-hidden="true" />
              {busy === "gmail-save" ? "Menyimpan..." : "Simpan Gmail"}
            </Button>
            <Button
              variant="secondary"
              disabled={!canEdit || Boolean(busy) || !gmail?.secretConfigured}
              onClick={() => void runAction("test", "gmail-smtp")}
            >
              <Play size={14} aria-hidden="true" />
              {busy === "gmail-smtp:test"
                ? "Menguji..."
                : gmailTestTarget.trim()
                  ? "Kirim Email Uji"
                  : "Test Koneksi"}
            </Button>
            {gmail?.enabled ? (
              <Button
                variant="danger"
                disabled={!canEdit || Boolean(busy)}
                onClick={() => void runAction("disable", "gmail-smtp")}
              >
                <Ban size={14} aria-hidden="true" />
                Nonaktifkan
              </Button>
            ) : (
              <Button
                variant="dark"
                disabled={!canEdit || Boolean(busy) || !gmail?.secretConfigured}
                onClick={() => void runAction("enable", "gmail-smtp")}
              >
                Aktifkan
              </Button>
            )}
          </div>
          {gmail?.lastTestedAt ? (
            <p className="text-[12px] text-[#52525B]">
              Tes terakhir {formatDateTime(gmail.lastTestedAt)} · diperbarui{" "}
              {formatDate(gmail.updatedAt)}
            </p>
          ) : null}
        </form>

        <form
          onSubmit={saveFonnte}
          className="flex flex-col gap-4 rounded-[22px] border border-[#E2E8F0] bg-white p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#09090B] text-white">
                  <MessageCircle size={16} aria-hidden="true" />
                </span>
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#09090B]">
                  {fonnteMeta?.label ?? "Fonnte"}
                </h2>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[#52525B]">
                {fonnteMeta?.description}
              </p>
            </div>
            <Badge tone={fonnte?.enabled ? "lime" : "neutral"}>
              {fonnte?.enabled ? "Aktif" : "Nonaktif"}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge tone={fonnte?.secretConfigured ? "success" : "warning"}>
              {fonnte?.secretConfigured ? "Token tersimpan" : "Token belum ada"}
            </Badge>
            <Badge tone={fonnte?.webhookSecretConfigured ? "success" : "warning"}>
              {fonnte?.webhookSecretConfigured
                ? "Webhook secret tersimpan"
                : "Webhook secret belum ada"}
            </Badge>
            {fonnte?.lastTestedAt ? (
              <Badge tone={fonnte.lastTestStatus === "ok" ? "success" : "danger"}>
                Tes terakhir: {fonnte.lastTestStatus === "ok" ? "berhasil" : "gagal"}
              </Badge>
            ) : null}
          </div>

          <div className="rounded-[16px] bg-[#F4F4F5] p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[12px] font-semibold text-[#09090B]">
                Kuota outbound {quota?.period ?? "—"}
              </p>
              <span className="tabular-nums text-[12.5px] font-semibold text-[#09090B]">
                {quota ? `${quota.used} / ${quota.limit}` : "—"}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaLow ? "bg-[#EF4444]" : "bg-[#2563EB]"
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#52525B]">
              {quota
                ? `Sisa ${quota.remaining} pesan. Reset ${formatDateTime(quota.resetsAt)} (bulan kalender Asia/Jakarta). Pesan uji ikut dihitung saat diterima provider; penolakan eksplisit tidak dihitung.`
                : "Belum ada data kuota."}
            </p>
          </div>

          <Field
            label="Token Fonnte"
            htmlFor="fonnte-token"
            hint={
              fonnte?.secretConfigured
                ? "Tersimpan terenkripsi. Kosongkan jika tidak ingin mengganti."
                : "Salin device token dari dashboard Fonnte."
            }
          >
            <PasswordInput
              id="fonnte-token"
              value={fonnteToken}
              onChange={(e) => setFonnteToken(e.target.value)}
              disabled={!canEdit}
              placeholder={fonnte?.secretConfigured ? "Isi hanya untuk mengganti" : "Token perangkat Fonnte"}
              autoComplete="new-password"
              maxLength={512}
            />
          </Field>

          <Field
            label="Webhook secret"
            htmlFor="fonnte-webhook-secret"
            hint={
              fonnte?.webhookSecretConfigured
                ? "Tersimpan terenkripsi. Isi hanya untuk mengganti. Fonnte harus mengirim ?secret=... atau header x-webhook-secret."
                : "Minimal 16 karakter tanpa spasi. Wajib untuk menerima pesan inbound & STOP."
            }
          >
            <PasswordInput
              id="fonnte-webhook-secret"
              value={fonnteWebhookSecret}
              onChange={(e) => setFonnteWebhookSecret(e.target.value)}
              disabled={!canEdit}
              placeholder="minimal 16 karakter"
              autoComplete="new-password"
              maxLength={128}
            />
          </Field>

          <div className="rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#09090B]">
                <Webhook size={14} aria-hidden="true" /> URL webhook inbound
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={!webhookUrl}
                onClick={() => void copyWebhookUrl()}
              >
                <Copy size={13} aria-hidden="true" /> Salin
              </Button>
            </div>
            <code className="mt-2 block break-all rounded-[10px] bg-white px-2.5 py-2 text-[11.5px] text-[#374151] ring-1 ring-[#E2E8F0]">
              {webhookUrl ? `${webhookUrl}?secret=<webhook-secret>` : "Memuat URL..."}
            </code>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#52525B]">
              Daftarkan URL ini di pengaturan callback Fonnte. Permintaan tanpa secret yang
              cocok ditolak 401; pesan <strong>STOP</strong> otomatis meng-opt-out lead dan
              membatalkan antrean.
            </p>
          </div>

          <Field
            label="Nomor WhatsApp tujuan uji"
            htmlFor="fonnte-test-target"
            hint="Wajib untuk tes pesan. Contoh: 081234567890."
          >
            <Input
              id="fonnte-test-target"
              value={fonnteTestTarget}
              onChange={(e) => setFonnteTestTarget(e.target.value)}
              disabled={!canEdit || !fonnte?.secretConfigured}
              placeholder="081234567890"
              inputMode="tel"
            />
          </Field>

          {fonnte?.lastError ? (
            <Alert tone="error" className="text-[12.5px]">
              Tes terakhir gagal: {fonnte.lastError}
            </Alert>
          ) : null}

          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-4">
            <Button type="submit" disabled={!canEdit || Boolean(busy)}>
              <Save size={15} aria-hidden="true" />
              {busy === "fonnte-save" ? "Menyimpan..." : "Simpan Fonnte"}
            </Button>
            <Button
              variant="secondary"
              disabled={
                !canEdit || Boolean(busy) || !fonnte?.secretConfigured || !fonnteTestTarget.trim()
              }
              onClick={() => void runAction("test", "fonnte")}
            >
              <Play size={14} aria-hidden="true" />
              {busy === "fonnte:test" ? "Mengirim..." : "Kirim Pesan Uji"}
            </Button>
            {fonnte?.enabled ? (
              <Button
                variant="danger"
                disabled={!canEdit || Boolean(busy)}
                onClick={() => void runAction("disable", "fonnte")}
              >
                <Ban size={14} aria-hidden="true" />
                Nonaktifkan
              </Button>
            ) : (
              <Button
                variant="dark"
                disabled={!canEdit || Boolean(busy) || !fonnte?.secretConfigured}
                onClick={() => void runAction("enable", "fonnte")}
              >
                Aktifkan
              </Button>
            )}
          </div>
          {fonnte?.lastTestedAt ? (
            <p className="flex items-center gap-1.5 text-[12px] text-[#52525B]">
              <CheckCircle2
                size={13}
                className={fonnte.lastTestStatus === "ok" ? "text-[#10B981]" : "text-[#EF4444]"}
                aria-hidden="true"
              />
              Tes terakhir {formatDateTime(fonnte.lastTestedAt)}
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
