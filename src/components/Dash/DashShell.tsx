"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardList,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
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
  phase?: string;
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
    label: "Fase 2",
    items: [
      { segment: "/outbox", label: "Outbox", icon: Inbox, phase: "P2" },
      { segment: "/leads", label: "Leads", icon: ClipboardList, phase: "P2" },
    ],
  },
  {
    label: "Pengelolaan",
    items: [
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
    <div className="flex h-full flex-col">
      <div className="px-4 pt-5 pb-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 text-[#09090B]"
        >
          <img
            src="/brand/icon-acsent-160.jpg"
            alt=""
            width={34}
            height={34}
            className="h-[34px] w-[34px] rounded-lg object-cover"
          />
          <span className="flex flex-col leading-none">
            <span className="text-[16px] font-semibold tracking-[-0.02em]">Aurpact</span>
            <span className="mt-1 text-[12px] text-[#52525B]">Pacta by Auren</span>
          </span>
        </Link>
      </div>

      <div className="mx-4 rounded-xl border border-[#E2E8F0] bg-[#FAFAFA] px-3 py-2.5">
        <p className="text-[11px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
          Workspace
        </p>
        <p className="mt-1 truncate text-[14px] font-semibold text-[#09090B]">
          {workspace?.name ?? "Aurenco Core"}
        </p>
        <p className="mt-0.5 text-[12px] text-[#52525B]">
          {workspace ? ROLE_LABELS[workspace.role] : "Operator"}
        </p>
      </div>

      <nav
        aria-label="Navigasi dashboard"
        className="mt-4 flex-1 space-y-5 overflow-y-auto px-3 pb-4"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2 pb-1.5 text-[11px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              {group.label}
            </p>
            <ul className="space-y-0.5">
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
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-medium transition-colors",
                        active
                          ? "bg-[#EFF6FF] text-[#1D4ED8]"
                          : "text-[#3F3F46] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                      )}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.phase ? (
                        <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]">
                          {item.phase}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E2E8F0] p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[12px] font-semibold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-[#09090B]">{user.name}</p>
            <p className="truncate text-[12px] text-[#52525B]">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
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
    <div className="flex min-h-svh bg-[#FAFAFA]">
      <aside className="sticky top-0 hidden h-svh w-[248px] shrink-0 border-r border-[#E2E8F0] bg-white lg:block">
        <SidebarContent
          workspace={workspace}
          user={user}
          base={base}
          relative={relative}
          onLogout={handleLogout}
        />
      </aside>

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#3F3F46] hover:bg-[#F4F4F5]"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/brand/icon-acsent-160.jpg"
              alt=""
              width={26}
              height={26}
              className="h-[26px] w-[26px] rounded-md object-cover"
            />
            <span className="truncate text-[14px] font-semibold text-[#09090B]">
              {workspace?.name ?? "Aurpact"}
            </span>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[11px] font-semibold text-white">
            {initials(user.name)}
          </span>
        </header>

        <main className="min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-[1120px]">{children}</div>
        </main>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-[#09090B]/45"
          />
          <div className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col bg-white shadow-[0_18px_50px_rgba(9,9,11,0.25)]">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Tutup menu navigasi"
              className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F4F4F5]"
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
