"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ROLE_LABELS,
  useAuth,
} from "@/components/Contexts/AuthContext";
import { Alert, Badge, Button, Card, PageHeader, Spinner } from "@/components/ui";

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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!session) {
    return (
      <div className="py-16">
        <Spinner label="Memuat akun…" />
      </div>
    );
  }

  const { user, workspaces, currentWorkspace } = session;

  async function handleRefresh() {
    setBusy(true);
    setError(null);
    setMessage(null);
    const next = await refreshSession();
    setBusy(false);
    if (next) setMessage("Sesi berhasil disegarkan.");
    else setError("Sesi tidak dapat disegarkan. Silakan masuk ulang.");
  }

  async function handleSignOut() {
    setBusy(true);
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div>
      <PageHeader
        title="Akun"
        description="Identitas pengguna, status verifikasi email, dan keanggotaan workspace."
      />

      <div className="mt-7 grid gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[18px] font-semibold text-white">
              {initials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#09090B]">
                  {user.name}
                </h2>
                {user.emailVerifiedAt ? (
                  <Badge tone="success">Email terverifikasi</Badge>
                ) : (
                  <Badge tone="warning">Belum terverifikasi</Badge>
                )}
              </div>
              <p className="mt-1 text-[14px] break-all text-[#52525B]">{user.email}</p>
              {!user.emailVerifiedAt ? (
                <p className="mt-3 text-[13px] leading-relaxed text-[#52525B]">
                  Verifikasi email agar status akun tercatat lengkap di daftar
                  anggota.{" "}
                  <Link
                    href="/verify-email"
                    className="font-medium text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-4 hover:decoration-[#2563EB]"
                  >
                    Buka halaman verifikasi
                  </Link>
                  .
                </p>
              ) : null}
            </div>
          </div>

          {error ? <Alert className="mt-5">{error}</Alert> : null}
          {message ? (
            <Alert tone="success" className="mt-5">
              {message}
            </Alert>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-2 border-t border-[#F1F5F9] pt-5">
            <Button variant="secondary" onClick={handleRefresh} disabled={busy}>
              Segarkan sesi
            </Button>
            <Button variant="danger" onClick={handleSignOut} disabled={busy}>
              Keluar dari akun
            </Button>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="text-[16px] font-semibold text-[#09090B]">
            Keanggotaan workspace
          </h2>
          <ul className="mt-4 space-y-3">
            {workspaces.map((workspace) => {
              const active = currentWorkspace?.slug === workspace.slug;
              return (
                <li
                  key={workspace.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] bg-[#FAFAFA] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#09090B]">
                      {workspace.name}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#52525B]">
                      {workspace.slug}
                      {active ? " · aktif" : ""}
                    </p>
                  </div>
                  <Badge tone={workspace.role === "owner" || workspace.role === "admin" ? "info" : "neutral"}>
                    {ROLE_LABELS[workspace.role]}
                  </Badge>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[13px] leading-relaxed text-[#52525B]">
            Sesi disinkronkan antar-tab browser. Access token diperbarui otomatis
            dari refresh cookie saat halaman memanggil API workspace.
          </p>
        </Card>
      </div>
    </div>
  );
}
