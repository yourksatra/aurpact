"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardList,
  FileText,
  Inbox,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Radio,
  Settings,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { AuthGate } from "@/components/Security/AuthGate";
import {
  ROLE_LABELS,
  useAuth,
  type AuthUser,
  type WorkspaceSummary,
} from "@/components/Contexts/AuthContext";
import { cn } from "@/lib/utils";

interface NavItem {
  segment: string;
  label: string;
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" }>;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { segment: "", label: "Ringkasan", icon: LayoutDashboard },
      { segment: "/products", label: "Produk", icon: Package },
      { segment: "/simulator", label: "Simulator", icon: MessageSquare },
      { segment: "/offers", label: "Penawaran", icon: FileText },
    ],
  },
  {
    label: "Pipeline",
    items: [
      { segment: "/outbox", label: "Outbox", icon: Inbox },
      { segment: "/leads", label: "Leads", icon: ClipboardList },
    ],
  },
  {
    label: "Pengelolaan",
    items: [
      { segment: "/channels", label: "Channel", icon: Radio },
      { segment: "/payments", label: "Pembayaran", icon: Landmark },
      { segment: "/ai", label: "AI Provider", icon: Sparkles },
      { segment: "/users", label: "Pengguna", icon: Users },
      { segment: "/org", label: "Workspace", icon: Settings },
      { segment: "/account", label: "Akun", icon: UserRound },
    ],
  },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function isActive(relative: string, segment: string) {
  if (!segment) return relative === "/" || relative === "";
  return relative === segment || relative.startsWith(segment + "/");
}

function SidebarContent({
  workspace,
  user,
  base,
  relative,
  onLogout,
  onNavigate,
}: {
  workspace: WorkspaceSummary | null;
  user: AuthUser;
  base: string;
  relative: string;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-2 pt-1 pb-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 text-white"
        >
          <img
            src="/brand/icon-acsent-160.jpg"
            alt=""
            width={38}
            height={38}
            className="h-[38px] w-[38px] rounded-[14px] object-cover ring-1 ring-white/15"
          />
          <span className="flex flex-col leading-none">
            <span className="text-[17px] font-semibold tracking-[-0.02em]">Aurpact</span>
            <span className="mt-1 text-[12px] text-[#CBD5E1]">Pacta by Auren</span>
          </span>
        </Link>
      </div>

      <div className="rounded-[18px] bg-[#18181B] px-3.5 py-3">
        <p className="text-[10px] font-semibold tracking-[0.12em] text-[#CBD5E1] uppercase">
          Workspace
        </p>
        <p className="mt-1 truncate text-[14px] font-semibold text-white">
          {workspace?.name ?? "Aurenco Core"}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="truncate text-[12px] text-[#CBD5E1]">
            {workspace?.slug ?? "aurenco-core"}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white">
            {workspace ? ROLE_LABELS[workspace.role] : "Operator"}
          </span>
        </div>
      </div>

      <nav
        aria-label="Navigasi dashboard"
        className="mt-5 min-h-0 flex-1 space-y-5 overflow-y-auto px-1 pb-4"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.12em] text-[#CBD5E1] uppercase">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(relative, item.segment);
                return (
                  <li key={item.segment || "overview"}>
                    <Link
                      href={`${base}${item.segment}`}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2.5 rounded-full px-3.5 text-[14px] font-medium transition-colors",
                        active
                          ? "bg-[#2563EB] text-white shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                          : "text-[#CBD5E1] hover:bg-[#18181B] hover:text-white"
                      )}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span className="flex-1 truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto rounded-[18px] bg-[#18181B] p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[12px] font-bold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">{user.name}</p>
            <p className="truncate text-[11px] text-[#CBD5E1]">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F4F4F5] text-[13px] font-semibold text-[#09090B] transition-colors hover:bg-white"
        >
          <LogOut size={15} aria-hidden="true" />
          Keluar
        </button>
      </div>
    </div>
  );
}

function Shell({
  orgslug,
  children,
}: {
  orgslug: string;
  children: React.ReactNode;
}) {
  const { session, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const user = session!.user;
  const workspace =
    session!.workspaces.find((w) => w.slug === orgslug) ?? session!.currentWorkspace;
  const directPrefix = `/orgs/${orgslug}`;
  const base =
    pathname === directPrefix || pathname.startsWith(`${directPrefix}/`)
      ? directPrefix
      : "/dash";
  const relative = pathname.startsWith(base)
    ? pathname.slice(base.length) || "/"
    : pathname;

  const handleLogout = () => {
    void signOut().then(() => {
      router.replace("/login");
      router.refresh();
    });
  };

  return (
    <div className="min-h-svh bg-[#F1F5F9] lg:p-3">
      <div className="flex min-h-svh gap-3 lg:min-h-[calc(100svh-24px)]">
        <aside className="sticky top-3 hidden h-[calc(100svh-24px)] w-[256px] shrink-0 rounded-[28px] bg-[#09090B] p-4 shadow-[0_18px_40px_rgba(9,9,11,0.18)] lg:block">
          <SidebarContent
            workspace={workspace}
            user={user}
            base={base}
            relative={relative}
            onLogout={handleLogout}
          />
        </aside>

        <div className="flex min-h-svh min-w-0 flex-1 flex-col bg-[#F4F4F5] lg:min-h-[calc(100svh-24px)] lg:rounded-[28px] lg:border lg:border-[#E2E8F0] lg:shadow-[0_18px_40px_rgba(9,9,11,0.06)]">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 rounded-t-[28px] bg-[#09090B] px-4 text-white lg:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F5] text-[#09090B] transition-colors hover:bg-white"
            >
              <Menu size={19} aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[11px] font-bold text-white">
                {initials(user.name)}
              </span>
              <span className="truncate text-[14px] font-semibold text-white">
                {workspace?.name ?? "Aurpact"}
              </span>
            </div>
            <span className="rounded-full bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1]">
              {workspace ? ROLE_LABELS[workspace.role] : "Operator"}
            </span>
          </header>

          <main className="min-w-0 flex-1 px-4 py-5 sm:px-7 lg:px-10 lg:py-8">
            <div className="mx-auto w-full max-w-[1160px]">{children}</div>
          </main>
        </div>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-[#09090B]/55 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 left-0 flex w-[286px] max-w-[86vw] flex-col rounded-r-[28px] bg-[#09090B] p-4 shadow-[0_24px_60px_rgba(9,9,11,0.35)]">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Tutup menu navigasi"
              className="absolute top-5 right-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#18181B] text-white transition-colors hover:bg-[#27272A]"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <SidebarContent
              workspace={workspace}
              user={user}
              base={base}
              relative={relative}
              onLogout={handleLogout}
              onNavigate={() => setMenuOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DashShell({
  orgslug,
  children,
}: {
  orgslug: string;
  children: React.ReactNode;
}) {
  return (
    <AuthGate orgslug={orgslug}>
      <Shell orgslug={orgslug}>{children}</Shell>
    </AuthGate>
  );
}
