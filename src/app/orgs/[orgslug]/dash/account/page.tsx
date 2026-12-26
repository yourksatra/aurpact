"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  KeyRound,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { ROLE_LABELS, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Button,
  Field,
  Input,
  PasswordInput,
  Spinner,
} from "@/components/ui";
import { apiError, cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function AccountPage() {
  const { session, refreshSession, signOut } = useAuth();
  const router = useRouter();

  const [name, setName] = useState(session?.user.name ?? "");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameNotice, setNameNotice] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user.name) setName(session.user.name);
  }, [session?.user.name]);

  if (!session) {
    return (
      <div className="py-16">
        <Spinner label="Memuat akun…" />
      </div>
    );
  }

  const { user, workspaces, currentWorkspace } = session;

  async function handleNameSave(e: FormEvent) {
    e.preventDefault();
    if (nameBusy) return;
    setNameError(null);
    setNameNotice(null);
    if (!name.trim()) {
      setNameError("Nama wajib diisi.");
      return;
    }
    setNameBusy(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!res.ok) {
        setNameError(await apiError(res, "Gagal memperbarui nama."));
        return;
      }
      await refreshSession();
      setNameNotice("Nama profil berhasil diperbarui.");
    } catch {
      setNameError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setNameBusy(false);
    }
  }

  async function handlePasswordSave(e: FormEvent) {
    e.preventDefault();
    if (passwordBusy) return;
    setPasswordError(null);
    setPasswordNotice(null);
    if (!currentPassword || !newPassword) {
      setPasswordError("Isi kata sandi lama dan kata sandi baru.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("Kata sandi baru harus berbeda dari kata sandi lama.");
      return;
    }
    setPasswordBusy(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!res.ok) {
        setPasswordError(await apiError(res, "Gagal mengganti kata sandi."));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordNotice(
        "Kata sandi diperbarui. Sesi lain di perangkat berbeda telah dikeluarkan."
      );
    } catch {
      setPasswordError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleRefresh() {
    setSessionBusy(true);
    setSessionError(null);
    setSessionNotice(null);
    const next = await refreshSession();
    setSessionBusy(false);
    if (next) setSessionNotice("Sesi berhasil disegarkan.");
    else setSessionError("Sesi tidak dapat disegarkan. Silakan masuk ulang.");
  }

  async function handleSignOut() {
    setSessionBusy(true);
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  const busy = nameBusy || passwordBusy || sessionBusy;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
          Profil &amp; keamanan
        </p>
        <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
          Akun
        </h1>
        <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-[#525A62]">
          Perbarui nama, ganti kata sandi dengan verifikasi kata sandi lama, dan kelola
          sesi serta keanggotaan workspace.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <section className="rounded-[22px] bg-white p-5 shadow-[0_1px_0_rgba(15,20,25,0.05)] sm:p-6">
            <div className="flex flex-wrap items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1F242A] text-[18px] font-semibold text-[#F8F000]">
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#1F242A]">
                    {user.name}
                  </h2>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      user.emailVerifiedAt
                        ? "bg-[#DDF2B5] text-[#2D4711]"
                        : "bg-[#F8F000] text-[#1F242A]"
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        user.emailVerifiedAt ? "bg-[#65A30D]" : "bg-[#1F242A]"
                      )}
                      aria-hidden="true"
                    />
                    {user.emailVerifiedAt ? "Email terverifikasi" : "Belum terverifikasi"}
                  </span>
                </div>
                <p className="mt-1 text-[13.5px] break-all text-[#525A62]">{user.email}</p>
                {!user.emailVerifiedAt ? (
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#525A62]">
                    Verifikasi email agar status akun lengkap di daftar anggota.{" "}
                    <Link
                      href="/verify-email"
                      className="font-semibold text-[#1F242A] underline underline-offset-4"
                    >
                      Buka halaman verifikasi
                    </Link>
                    .
                  </p>
                ) : null}
              </div>
            </div>

            <form
              onSubmit={handleNameSave}
              className="mt-5 space-y-3 border-t border-[#E5E9ED] pt-5"
            >
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#525A62] uppercase">
                Profil
              </p>
              {nameError ? <Alert className="rounded-[16px]">{nameError}</Alert> : null}
              {nameNotice ? (
                <Alert
                  tone="success"
                  className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]"
                >
                  {nameNotice}
                </Alert>
              ) : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <Field label="Nama tampilan" htmlFor="profile-name" className="flex-1">
                  <Input
                    id="profile-name"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Anda"
                  />
                </Field>
                <Button
                  type="submit"
                  disabled={nameBusy || busy}
                  className="rounded-full bg-[#1F242A] text-white hover:bg-[#363D45] disabled:hover:bg-[#1F242A]"
                >
                  <Save size={14} aria-hidden="true" />
                  {nameBusy ? "Menyimpan…" : "Simpan nama"}
                </Button>
              </div>
            </form>
          </section>

          <section className="rounded-[22px] bg-white p-5 shadow-[0_1px_0_rgba(15,20,25,0.05)] sm:p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DDE3E8] text-[#1F242A]">
                <KeyRound size={15} aria-hidden="true" />
              </span>
              Ganti kata sandi
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#525A62]">
              Kata sandi lama diverifikasi di server. Setelah berhasil, sesi di perangkat
              lain dikeluarkan dan token reset/magic-link yang belum terpakai dibatalkan.
            </p>
            <form onSubmit={handlePasswordSave} className="mt-4 space-y-4">
              {passwordError ? <Alert className="rounded-[16px]">{passwordError}</Alert> : null}
              {passwordNotice ? (
                <Alert
                  tone="success"
                  className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]"
                >
                  <span className="flex items-center gap-1.5">
                    <Check size={14} aria-hidden="true" />
                    {passwordNotice}
                  </span>
                </Alert>
              ) : null}
              <Field label="Kata sandi lama" htmlFor="profile-current-password">
                <PasswordInput
                  id="profile-current-password"
                  required
                  autoComplete="current-password"
                  maxLength={256}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Kata sandi baru"
                  htmlFor="profile-new-password"
                  hint="Minimal 8 karakter."
                >
                  <PasswordInput
                    id="profile-new-password"
                    required
                    minLength={8}
                    maxLength={256}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </Field>
                <Field label="Ulangi kata sandi baru" htmlFor="profile-confirm-password">
                  <PasswordInput
                    id="profile-confirm-password"
                    required
                    minLength={8}
                    maxLength={256}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={passwordBusy || busy}
                  className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
                >
                  {passwordBusy ? "Memperbarui…" : "Perbarui kata sandi"}
                </Button>
              </div>
            </form>
          </section>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-[22px] bg-[#DDE3E8] p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
              Keanggotaan workspace
            </h2>
            <ul className="mt-4 space-y-2.5">
              {workspaces.map((workspace) => {
                const active = currentWorkspace?.slug === workspace.slug;
                return (
                  <li
                    key={workspace.id}
                    className="flex items-center justify-between gap-3 rounded-[16px] bg-white px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#1F242A]">
                        {workspace.name}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#525A62]">
                        {workspace.slug}
                        {active ? " · aktif" : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                        workspace.role === "owner"
                          ? "bg-[#1F242A] text-white"
                          : workspace.role === "admin"
                            ? "bg-[#F8F000] text-[#1F242A]"
                            : workspace.role === "operator"
                              ? "bg-[#DDF2B5] text-[#2D4711]"
                              : "bg-[#E5E9ED] text-[#4B5563]"
                      )}
                    >
                      {ROLE_LABELS[workspace.role]}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-[12px] leading-relaxed text-[#525A62]">
              Access token diperbarui otomatis dari refresh cookie saat halaman memanggil
              API workspace.
            </p>
          </section>

          <section className="rounded-[22px] bg-[#2E343B] p-5 text-white sm:p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <ShieldCheck size={16} aria-hidden="true" className="text-[#F8F000]" />
              Sesi aktif
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#CBD5E1]">
              Segarkan token sesi atau keluar dari akun di browser ini.
            </p>
            {sessionError ? (
              <p className="mt-3 rounded-[14px] bg-[#FEE2E2] px-3 py-2 text-[12px] text-[#991B1B]">
                {sessionError}
              </p>
            ) : null}
            {sessionNotice ? (
              <p className="mt-3 rounded-[14px] bg-[#DDF2B5] px-3 py-2 text-[12px] text-[#2D4711]">
                {sessionNotice}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRefresh()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#363D45] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#3E464F] disabled:opacity-50"
              >
                <RefreshCw size={14} aria-hidden="true" />
                Segarkan sesi
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOut()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FEE2E2] px-4 text-[12.5px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FED7D7] disabled:opacity-50"
              >
                <LogOut size={14} aria-hidden="true" />
                Keluar dari akun
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
