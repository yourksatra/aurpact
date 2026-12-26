"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import {
  ROLE_LABELS,
  ROLE_RANK,
  useAuth,
  type WorkspaceRole,
} from "@/components/Contexts/AuthContext";
import { Button, Spinner } from "@/components/ui";

export function AuthGate({
  orgslug,
  minRole = "viewer",
  children,
}: {
  orgslug: string;
  minRole?: WorkspaceRole;
  children: React.ReactNode;
}) {
  const { status, session, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== "unauthenticated") return;
    const next = `${pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [status, pathname, router]);

  if (status === "loading") {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#DDE3E8]">
        <Spinner label="Memeriksa sesi…" />
      </div>
    );
  }

  if (status === "unauthenticated" || !session) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#DDE3E8]">
        <Spinner label="Mengalihkan ke halaman masuk…" />
      </div>
    );
  }

  const membership = session.workspaces.find((w) => w.slug === orgslug);
  if (!membership || ROLE_RANK[membership.role] < ROLE_RANK[minRole]) {
    const fallback = session.workspaces[0];
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#DDE3E8] px-6">
        <div className="w-full max-w-[460px] rounded-[22px] border border-[#C8D0D8] bg-white p-7 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B]">
            <ShieldAlert size={20} aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-[#1F242A]">
            Akses workspace ditolak
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#525A62]">
            {membership
              ? `Peran ${ROLE_LABELS[membership.role]} belum cukup untuk membuka halaman ini. Diperlukan peran minimal ${ROLE_LABELS[minRole]}.`
              : `Akun ${session.user.email} bukan anggota workspace "${orgslug}".`}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {fallback && fallback.slug !== orgslug ? (
              <Link
                href={`/orgs/${fallback.slug}/dash`}
                className="inline-flex h-10 items-center rounded-full bg-[#F8F000] px-4 text-[14px] font-semibold text-[#1F242A] hover:bg-[#EAE200]"
              >
                Buka {fallback.name}
              </Link>
            ) : (
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-full bg-[#F8F000] px-4 text-[14px] font-semibold text-[#1F242A] hover:bg-[#EAE200]"
              >
                Kembali ke beranda
              </Link>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                void signOut().then(() => router.replace("/login"));
              }}
            >
              Keluar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
