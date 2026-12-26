"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams, usePathname } from "next/navigation";
import {
  Building2,
  Clock,
  Gauge,
  Save,
  ShieldCheck,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, Input, Select, Spinner } from "@/components/ui";
import { apiError, dashBasePath, formatDate } from "@/lib/utils";

interface WorkspaceSettings {
  id: string;
  name: string;
  slug: string;
  pacingPerHour: number;
  quietHoursStart: number;
  quietHoursEnd: number;
  autoApproveLowRisk: boolean;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const CURRENCIES = ["IDR", "USD", "SGD", "MYR", "AUD", "EUR"];

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export default function OrgSettingsPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const pathname = usePathname();
  dashBasePath(pathname, orgslug);
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const role = membership?.role ?? "viewer";
  const canEdit = role === "owner" || role === "admin";

  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("IDR");
  const [pacingPerHour, setPacingPerHour] = useState("20");
  const [quietHoursStart, setQuietHoursStart] = useState("21");
  const [quietHoursEnd, setQuietHoursEnd] = useState("8");
  const [autoApproveLowRisk, setAutoApproveLowRisk] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/settings`, { signal });
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat pengaturan."));
        const data = (await res.json()) as { settings: WorkspaceSettings };
        const s = data.settings;
        setSettings(s);
        setName(s.name);
        setCurrency(s.currency);
        setPacingPerHour(String(s.pacingPerHour));
        setQuietHoursStart(String(s.quietHoursStart));
        setQuietHoursEnd(String(s.quietHoursEnd));
        setAutoApproveLowRisk(s.autoApproveLowRisk);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat pengaturan.");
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

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || saving) return;
    setSaveError(null);
    setNotice(null);
    const pacing = Number(pacingPerHour);
    if (!name.trim()) {
      setSaveError("Nama workspace wajib diisi.");
      return;
    }
    if (!Number.isInteger(pacing) || pacing < 1 || pacing > 10000) {
      setSaveError("Pacing per jam harus bilangan bulat 1–10000.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/settings`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          currency,
          pacingPerHour: pacing,
          quietHoursStart: Number(quietHoursStart),
          quietHoursEnd: Number(quietHoursEnd),
          autoApproveLowRisk,
        }),
      });
      if (!res.ok) {
        setSaveError(await apiError(res, "Gagal menyimpan pengaturan."));
        return;
      }
      const data = (await res.json()) as { settings: WorkspaceSettings };
      setSettings(data.settings);
      setNotice("Pengaturan workspace berhasil disimpan.");
      setReload((n) => n + 1);
    } catch {
      setSaveError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const multi = process.env.NEXT_PUBLIC_INSTANCE_TENANCY === "multi";

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
          Konfigurasi workspace
        </p>
        <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
          Workspace
        </h1>
        <p className="mt-1.5 max-w-[64ch] text-[14px] leading-relaxed text-[#525A62]">
          Identitas workspace, preferensi pengiriman, jam tenang, dan kebijakan
          persetujuan. Perubahan hanya dapat dilakukan Owner atau Admin.
        </p>
      </header>

      {!canEdit ? (
        <Alert
          tone="info"
          className="rounded-[16px] border-transparent bg-[#DDE3E8] text-[#1F242A]"
        >
          Anda masuk sebagai <strong>{role}</strong>. Pengaturan hanya dapat diubah oleh
          Owner atau Admin workspace; formulir ditampilkan dalam mode baca.
        </Alert>
      ) : null}

      {notice ? (
        <Alert
          tone="success"
          className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]"
        >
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

      {loading ? (
        <div className="py-16">
          <Spinner label="Memuat pengaturan workspace…" />
        </div>
      ) : settings ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-[22px] bg-white p-5 shadow-[0_1px_0_rgba(15,20,25,0.05)] sm:p-6 lg:col-span-7"
          >
            <section>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DDE3E8] text-[#1F242A]">
                  <Building2 size={15} aria-hidden="true" />
                </span>
                Identitas
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Nama workspace" htmlFor="org-name" className="sm:col-span-2">
                  <Input
                    id="org-name"
                    required
                    maxLength={120}
                    disabled={!canEdit}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aurenco Core"
                  />
                </Field>
                <Field label="Slug" htmlFor="org-slug" hint="Slug tidak dapat diubah dari UI.">
                  <Input id="org-slug" disabled value={settings.slug} readOnly />
                </Field>
                <Field label="Mata uang default" htmlFor="org-currency">
                  <Select
                    id="org-currency"
                    disabled={!canEdit}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {Array.from(new Set([currency, ...CURRENCIES])).map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </section>

            <section className="border-t border-[#E5E9ED] pt-5">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DDE3E8] text-[#1F242A]">
                  <Clock size={15} aria-hidden="true" />
                </span>
                Pacing &amp; jam tenang
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Field
                  label="Pacing per jam"
                  htmlFor="org-pacing"
                  hint="Batas pesan keluar per jam."
                >
                  <Input
                    id="org-pacing"
                    type="number"
                    min={1}
                    max={10000}
                    step={1}
                    required
                    disabled={!canEdit}
                    value={pacingPerHour}
                    onChange={(e) => setPacingPerHour(e.target.value)}
                  />
                </Field>
                <Field label="Jam tenang mulai" htmlFor="org-quiet-start">
                  <Select
                    id="org-quiet-start"
                    disabled={!canEdit}
                    value={quietHoursStart}
                    onChange={(e) => setQuietHoursStart(e.target.value)}
                  >
                    {HOURS.map((hour) => (
                      <option key={hour} value={hour}>
                        {hourLabel(hour)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Jam tenang selesai" htmlFor="org-quiet-end">
                  <Select
                    id="org-quiet-end"
                    disabled={!canEdit}
                    value={quietHoursEnd}
                    onChange={(e) => setQuietHoursEnd(e.target.value)}
                  >
                    {HOURS.map((hour) => (
                      <option key={hour} value={hour}>
                        {hourLabel(hour)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <p className="mt-3 rounded-[14px] bg-[#F4F6F8] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#525A62]">
                Jendela tenang:{" "}
                <span className="tabular-nums font-semibold text-[#1F242A]">
                  {hourLabel(Number(quietHoursStart))}–{hourLabel(Number(quietHoursEnd))}
                </span>
                . Preferensi ini tersimpan di workspace untuk dipakai kebijakan pengiriman
                berikutnya.
              </p>
            </section>

            <section className="border-t border-[#E5E9ED] pt-5">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DDE3E8] text-[#1F242A]">
                  <ShieldCheck size={15} aria-hidden="true" />
                </span>
                Kebijakan persetujuan
              </h2>
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-[16px] bg-[#F4F6F8] p-4">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={autoApproveLowRisk}
                  onChange={(e) => setAutoApproveLowRisk(e.target.checked)}
                  className="accent-[#1F242A] mt-0.5 h-4 w-4 shrink-0 rounded"
                />
                <span>
                  <span className="block text-[13.5px] font-semibold text-[#1F242A]">
                    Setujui otomatis draf risiko rendah
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-relaxed text-[#525A62]">
                    Tersimpan sebagai preferensi workspace. Penawaran harga, diskon, dan
                    tautan pembayaran tetap melewati Approval Outbox (HITL).
                  </span>
                </span>
              </label>
            </section>

            {saveError ? <Alert className="rounded-[16px]">{saveError}</Alert> : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E9ED] pt-5">
              <p className="text-[11.5px] text-[#6B7280]">
                Terakhir diperbarui {formatDate(settings.updatedAt)}
              </p>
              {canEdit ? (
                <Button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
                >
                  <Save size={15} aria-hidden="true" />
                  {saving ? "Menyimpan…" : "Simpan pengaturan"}
                </Button>
              ) : null}
            </div>
          </form>

          <aside className="space-y-4 lg:col-span-5">
            <section className="rounded-[22px] bg-[#2E343B] p-5 text-white sm:p-6">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[#CBD5E1] uppercase">
                Ringkasan workspace
              </p>
              <h2 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-white">
                {settings.name}
              </h2>
              <p className="mt-1 font-mono text-[12px] text-[#CBD5E1]">{settings.slug}</p>
              <dl className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-[16px] bg-[#363D45] p-3.5">
                  <dt className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1]">
                    <Gauge size={12} aria-hidden="true" /> Pacing
                  </dt>
                  <dd className="tabular-nums mt-1 text-[19px] font-semibold text-[#F8F000]">
                    {settings.pacingPerHour}
                    <span className="ml-1 text-[11px] font-normal text-[#CBD5E1]">
                      /jam
                    </span>
                  </dd>
                </div>
                <div className="rounded-[16px] bg-[#363D45] p-3.5">
                  <dt className="text-[11px] text-[#CBD5E1]">Mata uang</dt>
                  <dd className="mt-1 text-[19px] font-semibold text-white">
                    {settings.currency}
                  </dd>
                </div>
                <div className="rounded-[16px] bg-[#363D45] p-3.5">
                  <dt className="text-[11px] text-[#CBD5E1]">Jam tenang</dt>
                  <dd className="tabular-nums mt-1 text-[14px] font-semibold text-white">
                    {hourLabel(settings.quietHoursStart)}–{hourLabel(settings.quietHoursEnd)}
                  </dd>
                </div>
                <div className="rounded-[16px] bg-[#363D45] p-3.5">
                  <dt className="text-[11px] text-[#CBD5E1]">Auto-approve</dt>
                  <dd className="mt-1 text-[14px] font-semibold text-white">
                    {settings.autoApproveLowRisk ? "Aktif" : "Nonaktif"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-[22px] bg-[#DDE3E8] p-5 sm:p-6">
              <h2 className="text-[14px] font-semibold text-[#1F242A]">Mode instance</h2>
              <p className="mt-2 inline-flex rounded-full bg-[#1F242A] px-3 py-1 text-[11.5px] font-semibold text-[#F8F000]">
                {multi ? "Multi-tenant" : "Single-tenant · Aurenco Internal"}
              </p>
              <p className="mt-3 text-[13px] leading-relaxed text-[#4B5563]">
                {multi
                  ? "Setiap organisasi diakses lewat rute /orgs/[slug]/dash."
                  : "Rute /dash diteruskan ke workspace default oleh proxy Next.js. Struktur /orgs/[slug]/dash tetap tersedia untuk kesiapan multi-tenant."}
              </p>
              <p className="mt-3 text-[12px] leading-relaxed text-[#525A62]">
                Guardrail harga bersifat per produk: harga dasar, harga lantai, batas
                diskon, dan fakta terverifikasi wajib diisi sebelum produk aktif dipakai
                simulator.
              </p>
            </section>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
