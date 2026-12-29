"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams, usePathname } from "next/navigation";
import { CheckCircle2, KeyRound, Play, Save, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Badge, Button, Field, Input, PasswordInput, Spinner } from "@/components/ui";
import { apiError, dashBasePath, formatDate } from "@/lib/utils";
import type { AiProviderKey, AiProviderPreset } from "@/lib/ai/config";

interface AiConfigView {
  provider: AiProviderKey;
  baseUrl: string;
  model: string;
  enabled: boolean;
  temperature: number;
  timeoutMs: number;
  secretConfigured: boolean;
  maskedKey: string | null;
  decryptionError: boolean;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastError: string | null;
  updatedAt: string;
}

interface EnvFallbackView {
  configured: boolean;
  baseUrl: string | null;
  model: string | null;
  maskedKey: string | null;
}

interface AiApiPayload {
  config: AiConfigView | null;
  activeSource: "database" | "env" | "none";
  envFallback: EnvFallbackView;
  presets: AiProviderPreset[];
}

export default function AiSettingsPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const role = membership?.role ?? "viewer";
  const canEdit = role === "owner" || role === "admin";

  const [payload, setPayload] = useState<AiApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [provider, setProvider] = useState<AiProviderKey>("openai");
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [model, setModel] = useState("gpt-4o-mini");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [temperature, setTemperature] = useState("0");
  const [timeoutMs, setTimeoutMs] = useState("8000");

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
    source?: string;
  } | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/ai`, { signal });
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat konfigurasi AI."));
        const data = (await res.json()) as AiApiPayload;
        setPayload(data);
        if (data.config) {
          setProvider(data.config.provider);
          setBaseUrl(data.config.baseUrl);
          setModel(data.config.model);
          setEnabled(data.config.enabled);
          setTemperature(String(data.config.temperature));
          setTimeoutMs(String(data.config.timeoutMs));
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat konfigurasi AI.");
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
  }, [load]);

  function applyPreset(preset: AiProviderPreset) {
    setProvider(preset.key);
    if (preset.defaultBaseUrl) setBaseUrl(preset.defaultBaseUrl);
    if (preset.defaultModel) setModel(preset.defaultModel);
    setError(null);
    setNotice(null);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || saving) return;
    setError(null);
    setNotice(null);
    setTestResult(null);
    setSaving(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/ai`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          baseUrl: baseUrl.trim(),
          model: model.trim(),
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          ...(clearApiKey ? { clearApiKey: true } : {}),
          enabled,
          temperature: Number(temperature),
          timeoutMs: Number(timeoutMs),
        }),
      });
      if (!res.ok) throw new Error(await apiError(res, "Gagal menyimpan konfigurasi AI."));
      const data = (await res.json()) as AiApiPayload;
      setPayload(data);
      setApiKey("");
      setClearApiKey(false);
      setNotice("Konfigurasi AI tersimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi AI.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    if (!canEdit || testing) return;
    setError(null);
    setNotice(null);
    setTestResult(null);
    setTesting(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/ai/test`, { method: "POST" });
      const data = (await res.json()) as {
        ok?: boolean;
        source?: string;
        model?: string;
        latencyMs?: number;
        sampleReply?: string | null;
        error?: string | null;
      };
      if (res.ok && data.ok) {
        setTestResult({
          ok: true,
          latencyMs: data.latencyMs,
          source: data.source,
          message: `Terhubung ke ${data.model ?? model} (${data.latencyMs ?? 0} ms). Balasan: ${data.sampleReply ?? "OK"}`,
        });
      } else {
        setTestResult({
          ok: false,
          latencyMs: data.latencyMs,
          source: data.source,
          message: data.error || "Tes koneksi AI gagal.",
        });
      }
      await load();
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Tes koneksi AI gagal.",
      });
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-[22px] border border-[#E2E8F0] bg-white">
        <Spinner label="Memuat pengaturan AI..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#09090B]">
          AI Provider &amp; API Key
        </h1>
        <Alert tone="error">{loadError}</Alert>
        {!canEdit ? (
          <p className="text-[13px] text-[#52525B]">
            Hanya pemilik (Owner) atau Admin workspace yang dapat melihat dan mengubah kredensial AI.
          </p>
        ) : (
          <Button variant="secondary" onClick={() => void load()}>
            Muat ulang
          </Button>
        )}
      </div>
    );
  }

  const activeSourceLabel =
    payload?.activeSource === "database"
      ? "Database (Terenkripsi)"
      : payload?.activeSource === "env"
        ? "Fallback .env Server"
        : "Mode Deterministik (Non-LLM)";

  const activeTone =
    payload?.activeSource === "database"
      ? "lime"
      : payload?.activeSource === "env"
        ? "info"
        : "warning";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            AI Provider &amp; API Key
          </h1>
          <p className="mt-1.5 max-w-[62ch] text-[14.5px] leading-relaxed text-[#52525B]">
            Atur provider LLM untuk Dealing Brain dan Fact Auditor. Konfigurasi database
            dipakai lebih dulu, lalu jatuh kembali ke <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[12.5px]">.env</code>{" "}
            atau mode deterministik bila belum ada API key.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={activeTone}>Sumber aktif: {activeSourceLabel}</Badge>
          <Button
            variant="secondary"
            disabled={!canEdit || testing}
            onClick={() => void handleTest()}
          >
            <Play size={15} aria-hidden="true" />
            {testing ? "Menguji..." : "Test Koneksi AI"}
          </Button>
        </div>
      </div>

      {testResult ? (
        <Alert tone={testResult.ok ? "success" : "error"}>{testResult.message}</Alert>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {payload?.config?.decryptionError ? (
        <Alert tone="warning">
          API key tersimpan gagal didekripsi. Pastikan <code>INTEGRATION_ENCRYPTION_KEY</code> di server sama, atau masukkan ulang API key baru.
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-[22px] border border-[#E2E8F0] bg-white p-5 sm:p-6"
        >
          <div>
            <p className="text-[13px] font-semibold text-[#09090B]">Pilih Provider Preset</p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(payload?.presets ?? []).map((preset) => {
                const selected = provider === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => applyPreset(preset)}
                    className={`rounded-[16px] border p-3.5 text-left transition-colors ${
                      selected
                        ? "border-[#2563EB] bg-[#DBEAFE]/55 text-[#09090B]"
                        : "border-[#E2E8F0] bg-[#F4F4F5]/65 text-[#09090B] hover:border-[#CBD5E1]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold">{preset.label}</span>
                      {preset.hasFreeTier ? (
                        <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10.5px] font-semibold text-[#065F46]">
                          Free tier
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[12px] leading-snug text-[#52525B]">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Base URL (OpenAI-Compatible)" htmlFor="ai-base-url">
              <Input
                id="ai-base-url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                disabled={!canEdit}
                placeholder="https://api.openai.com/v1"
                required
              />
            </Field>
            <Field label="Model" htmlFor="ai-model">
              <Input
                id="ai-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                disabled={!canEdit}
                placeholder="gpt-4o-mini"
                required
              />
            </Field>
          </div>

          <Field
            label="API Key"
            htmlFor="ai-api-key"
            hint={
              payload?.config?.secretConfigured
                ? `Tersimpan terenkripsi: ${payload.config.maskedKey}. Kosongkan jika tidak ingin mengganti.`
                : "API key akan dienkripsi AES-256-GCM sebelum disimpan ke PostgreSQL."
            }
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <PasswordInput
                id="ai-api-key"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  if (e.target.value) setClearApiKey(false);
                }}
                disabled={!canEdit}
                placeholder={
                  provider === "ollama"
                    ? "Opsional untuk Ollama lokal"
                    : payload?.config?.secretConfigured
                      ? "Isi hanya jika ingin mengganti key"
                      : "sk-..."
                }
                autoComplete="new-password"
              />
              {payload?.config?.secretConfigured && canEdit ? (
                <Button
                  variant={clearApiKey ? "danger" : "secondary"}
                  onClick={() => setClearApiKey((v) => !v)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  {clearApiKey ? "Akan dihapus" : "Hapus key"}
                </Button>
              ) : null}
            </div>
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Temperature" htmlFor="ai-temp" hint="0 = paling stabil">
              <Input
                id="ai-temp"
                type="number"
                step="0.1"
                min="0"
                max="2"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Timeout (ms)" htmlFor="ai-timeout" hint="1000–30000 ms">
              <Input
                id="ai-timeout"
                type="number"
                step="500"
                min="1000"
                max="30000"
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-[14px] font-medium text-[#09090B]">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  disabled={!canEdit}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                Aktifkan konfigurasi DB
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <p className="text-[12.5px] text-[#52525B]">
              {payload?.config?.updatedAt
                ? `Terakhir diubah ${formatDate(payload.config.updatedAt)}`
                : "Belum ada konfigurasi AI di database."}
            </p>
            <Button type="submit" disabled={!canEdit || saving}>
              <Save size={15} aria-hidden="true" />
              {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
            </Button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-[22px] bg-[#09090B] p-5 text-white">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[#60A5FA]" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold">Urutan Resolusi AI</h2>
            </div>
            <ol className="mt-4 space-y-3 text-[13px] text-[#CBD5E1]">
              <li className="rounded-[14px] bg-[#18181B] p-3">
                <p className="font-semibold text-white">1. Database Workspace</p>
                <p className="mt-0.5 text-[12px]">
                  Dipakai jika aktif &amp; key tersedia (dienkripsi AES-256-GCM).
                </p>
              </li>
              <li className="rounded-[14px] bg-[#18181B] p-3">
                <p className="font-semibold text-white">2. Fallback .env</p>
                <p className="mt-0.5 text-[12px]">
                  {payload?.envFallback.configured
                    ? `Aktif: ${payload.envFallback.model} (${payload.envFallback.maskedKey})`
                    : "Belum ada LLM_API_KEY di server .env."}
                </p>
              </li>
              <li className="rounded-[14px] bg-[#18181B] p-3">
                <p className="font-semibold text-white">3. Mode Deterministik</p>
                <p className="mt-0.5 text-[12px]">
                  Guardrail harga &amp; klasifikasi rule-based tetap berjalan tanpa LLM.
                </p>
              </li>
            </ol>
          </div>

          <div className="rounded-[22px] border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-center gap-2 text-[#09090B]">
              <ShieldCheck size={16} className="text-[#2563EB]" aria-hidden="true" />
              <h2 className="text-[14px] font-semibold">Status Tes Terakhir</h2>
            </div>
            {payload?.config?.lastTestedAt ? (
              <div className="mt-3 space-y-1.5 text-[13px]">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    size={15}
                    className={
                      payload.config.lastTestStatus === "ok"
                        ? "text-[#10B981]"
                        : "text-[#EF4444]"
                    }
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[#09090B]">
                    {payload.config.lastTestStatus === "ok" ? "Berhasil" : "Gagal"}
                  </span>
                </div>
                <p className="text-[12px] text-[#52525B]">
                  {formatDate(payload.config.lastTestedAt)}
                </p>
                {payload.config.lastError ? (
                  <p className="rounded-[12px] bg-[#FEE2E2] px-2.5 py-2 text-[12px] text-[#991B1B]">
                    {payload.config.lastError}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-[#52525B]">
                Belum pernah diuji. Klik <strong>Test Koneksi AI</strong> setelah menyimpan.
              </p>
            )}
          </div>

          <div className="rounded-[22px] border border-[#E2E8F0] bg-[#F4F4F5] p-4 text-[12.5px] leading-relaxed text-[#52525B]">
            <div className="flex items-center gap-1.5 font-semibold text-[#09090B]">
              <KeyRound size={14} aria-hidden="true" />
              Catatan Keamanan
            </div>
            <p className="mt-1.5">
              Harga dan batas diskon tetap dikunci oleh backend PostgreSQL — AI hanya
              membantu klasifikasi niat &amp; pemilihan fakta terverifikasi katalog.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
