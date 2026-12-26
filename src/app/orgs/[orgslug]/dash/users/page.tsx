"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import {
  Check,
  Copy,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { apiFetch, useAuth } from "@/components/Contexts/AuthContext";
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PasswordInput,
  Select,
  Spinner,
} from "@/components/ui";
import { apiError, cn, formatDate } from "@/lib/utils";

type MemberRole = "owner" | "admin" | "operator" | "viewer";

interface MemberRow {
  id: string;
  workspaceId: string;
  userId: string;
  role: MemberRole;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Owner",
  admin: "Admin",
  operator: "Operator",
  viewer: "Viewer",
};

const ROLE_STYLES: Record<MemberRole, string> = {
  owner: "bg-[#1F242A] text-white",
  admin: "bg-[#F8F000] text-[#1F242A]",
  operator: "bg-[#DDF2B5] text-[#2D4711]",
  viewer: "bg-[#E5E9ED] text-[#4B5563]",
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function UsersPage() {
  const params = useParams<{ orgslug: string }>();
  const orgslug = params.orgslug;
  const { session } = useAuth();
  const membership = session?.workspaces.find((w) => w.slug === orgslug);
  const actorRole: MemberRole = membership?.role ?? "viewer";
  const canManage = actorRole === "owner" || actorRole === "admin";
  const currentUserId = session?.user.id ?? "";

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(canManage);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "operator",
  });
  const [addError, setAddError] = useState<string | null>(null);
  const [addSaving, setAddSaving] = useState(false);

  const [removing, setRemoving] = useState<MemberRow | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const loadMembers = useCallback(
    async (signal?: AbortSignal) => {
      if (!canManage) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const res = await apiFetch(`/api/orgs/${orgslug}/members`, { signal });
        if (!res.ok) throw new Error(await apiError(res, "Gagal memuat anggota."));
        const data = (await res.json()) as { members: MemberRow[] };
        setMembers(data.members ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat anggota.");
      } finally {
        setLoading(false);
      }
    },
    [canManage, orgslug]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadMembers(controller.signal);
    return () => controller.abort();
  }, [loadMembers, reload]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (addSaving) return;
    setAddError(null);
    const email = addForm.email.trim().toLowerCase();
    if (!email) {
      setAddError("Email wajib diisi.");
      return;
    }
    if (addForm.password && addForm.password.length < 8) {
      setAddError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (addForm.password && !addForm.name.trim()) {
      setAddError("Nama diperlukan untuk akun baru yang memiliki kata sandi.");
      return;
    }
    setAddSaving(true);
    try {
      const payload: Record<string, string> = { email, role: addForm.role };
      if (addForm.name.trim()) payload.name = addForm.name.trim();
      if (addForm.password) payload.password = addForm.password;
      const res = await apiFetch(`/api/orgs/${orgslug}/members`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setAddError(await apiError(res, "Gagal menambah anggota."));
        return;
      }
      setAddOpen(false);
      setAddForm({ name: "", email: "", password: "", role: "operator" });
      setNotice(`Anggota ${email} ditambahkan dengan peran ${ROLE_LABELS[addForm.role as MemberRole]}.`);
      setReload((n) => n + 1);
    } catch {
      setAddError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setAddSaving(false);
    }
  }

  async function changeRole(member: MemberRow, role: MemberRole) {
    if (busyId) return;
    setActionError(null);
    setNotice(null);
    setBusyId(member.user.id);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/members/${member.user.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        setActionError(await apiError(res, "Gagal mengubah peran anggota."));
        return;
      }
      setNotice(`Peran ${member.user.name} diperbarui menjadi ${ROLE_LABELS[role]}.`);
      setReload((n) => n + 1);
    } catch {
      setActionError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeMember() {
    if (!removing || busyId) return;
    setRemoveError(null);
    setBusyId(removing.user.id);
    try {
      const res = await apiFetch(`/api/orgs/${orgslug}/members/${removing.user.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setRemoveError(await apiError(res, "Gagal menghapus anggota."));
        return;
      }
      setNotice(`${removing.user.name} dikeluarkan dari workspace.`);
      setRemoving(null);
      setReload((n) => n + 1);
    } catch {
      setRemoveError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  const assignableRoles: MemberRole[] =
    actorRole === "owner" ? ["admin", "operator", "viewer"] : ["operator", "viewer"];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#525A62] uppercase">
            Akses &amp; peran workspace
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A] sm:text-[32px]">
            Pengguna workspace
          </h1>
          <p className="mt-1.5 max-w-[64ch] text-[14px] leading-relaxed text-[#525A62]">
            Kelola anggota dan peran RBAC: Owner, Admin, Operator, dan Viewer.
            Hanya Owner dan Admin yang dapat mengelola daftar ini.
          </p>
        </div>
        {canManage ? (
          <button
            type="button"
            onClick={() => {
              setAddError(null);
              setAddForm({ name: "", email: "", password: "", role: "operator" });
              setAddOpen(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F8F000] px-4 text-[13px] font-semibold text-[#1F242A] shadow-[0_1px_0_rgba(15,20,25,0.06)] transition-colors hover:bg-[#EAE200]"
          >
            <UserPlus size={15} aria-hidden="true" />
            Tambah anggota
          </button>
        ) : null}
      </header>

      {notice ? (
        <Alert
          tone="success"
          className="rounded-[16px] border-transparent bg-[#DDF2B5] text-[#2D4711]"
        >
          {notice}
        </Alert>
      ) : null}
      {actionError ? (
        <Alert className="rounded-[16px]">{actionError}</Alert>
      ) : null}

      {!canManage ? (
        <div className="rounded-[22px] bg-[#DDE3E8] p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2E343B] text-[#F8F000]">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-[#1F242A]">
                Manajemen anggota terbatas untuk Owner dan Admin
              </h2>
              <p className="mt-1.5 max-w-[58ch] text-[13.5px] leading-relaxed text-[#525A62]">
                Anda masuk sebagai{" "}
                <span className="font-semibold text-[#1F242A]">
                  {ROLE_LABELS[actorRole]}
                </span>
                . Minta Owner atau Admin workspace untuk menambah anggota, mengubah
                peran, atau mengeluarkan anggota.
              </p>
              {session ? (
                <div className="mt-4 inline-flex items-center gap-2.5 rounded-full bg-white px-3.5 py-2 text-[12.5px]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1F242A] text-[10px] font-bold text-white">
                    {initials(session.user.name)}
                  </span>
                  <span className="font-semibold text-[#1F242A]">{session.user.name}</span>
                  <span className="text-[#525A62]">{session.user.email}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : loadError ? (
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
      ) : loading ? (
        <div className="py-16">
          <Spinner label="Memuat anggota workspace…" />
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Users size={18} aria-hidden="true" />}
          title="Belum ada anggota"
          description="Tambahkan anggota pertama untuk mulai berkolaborasi di workspace."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#1F242A] px-3.5 py-1.5 text-[12px] font-semibold text-white">
              {members.length} anggota
            </span>
            {(["owner", "admin", "operator", "viewer"] as MemberRole[]).map((role) => {
              const count = members.filter((m) => m.role === role).length;
              if (!count) return null;
              return (
                <span
                  key={role}
                  className={cn(
                    "tabular-nums rounded-full px-3.5 py-1.5 text-[12px] font-semibold",
                    ROLE_STYLES[role]
                  )}
                >
                  {count} {ROLE_LABELS[role]}
                </span>
              );
            })}
          </div>

          <ul className="space-y-3">
            {members.map((member, index) => {
              const isSelf = member.user.id === currentUserId;
              const isOwner = member.role === "owner";
              const adminEditingAdmin =
                actorRole !== "owner" && member.role === "admin";
              const locked = isSelf || isOwner || adminEditingAdmin;
              const isBusy = busyId === member.user.id;
              const roleOptions: MemberRole[] =
                actorRole === "owner" ? ["admin", "operator", "viewer"] : ["operator", "viewer"];
              return (
                <li key={member.user.id}>
                  <article
                    className={cn(
                      "rounded-[22px] p-4 sm:p-5",
                      index % 2 === 1
                        ? "bg-[#DDE3E8]"
                        : "bg-white shadow-[0_1px_0_rgba(15,20,25,0.05)]"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F242A] text-[12px] font-bold text-white">
                          {initials(member.user.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#1F242A]">
                              {member.user.name}
                            </h2>
                            {isSelf ? (
                              <span className="rounded-full bg-[#F8F000] px-2 py-0.5 text-[10px] font-bold text-[#1F242A]">
                                Anda
                              </span>
                            ) : null}
                            {isOwner ? (
                              <span className="rounded-full bg-[#1F242A] px-2 py-0.5 text-[10px] font-bold text-white">
                                Pemilik workspace
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-[12.5px] text-[#525A62]">
                            {member.user.email}
                          </p>
                          <p className="mt-1 text-[11.5px] text-[#6B7280]">
                            Bergabung {formatDate(member.createdAt)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold",
                          ROLE_STYLES[member.role]
                        )}
                      >
                        {ROLE_LABELS[member.role]}
                      </span>
                    </div>

                    {!locked ? (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-3.5">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`role-${member.user.id}`}
                            className="text-[12px] font-medium text-[#525A62]"
                          >
                            Peran
                          </label>
                          <select
                            id={`role-${member.user.id}`}
                            value={member.role}
                            disabled={isBusy}
                            onChange={(e) =>
                              void changeRole(member, e.target.value as MemberRole)
                            }
                            className="h-9 rounded-full border border-[#C8D0D8] bg-white px-3 text-[12.5px] font-medium text-[#1F242A] focus:border-[#1F242A] focus:outline-none disabled:opacity-50"
                          >
                            {roleOptions.map((role) => (
                              <option key={role} value={role}>
                                {ROLE_LABELS[role]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRemoveError(null);
                            setRemoving(member);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FEE2E2] px-3.5 text-[12px] font-semibold text-[#991B1B] transition-colors hover:bg-[#FED7D7] disabled:opacity-50"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          Keluarkan
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 border-t border-black/5 pt-3 text-[11.5px] text-[#6B7280]">
                        {isSelf
                          ? "Anda tidak dapat mengubah peran atau menghapus akun sendiri."
                          : isOwner
                            ? "Peran Owner workspace tidak dapat diubah atau dihapus dari halaman ini."
                            : "Hanya Owner yang dapat mengubah atau menghapus anggota Admin."}
                      </p>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Modal
        open={addOpen}
        onClose={() => {
          if (!addSaving) setAddOpen(false);
        }}
        title="Tambah anggota"
        description="Jika email sudah terdaftar, anggota langsung ditambahkan tanpa perlu kata sandi. Untuk akun baru, isi nama dan kata sandi awal."
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-full"
              onClick={() => setAddOpen(false)}
              disabled={addSaving}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="member-add-form"
              className="rounded-full bg-[#F8F000] text-[#1F242A] hover:bg-[#EAE200] disabled:hover:bg-[#F8F000]"
              disabled={addSaving}
            >
              {addSaving ? "Menambahkan…" : "Tambah anggota"}
            </Button>
          </>
        }
      >
        <form id="member-add-form" onSubmit={handleAdd} className="space-y-4">
          {addError ? <Alert>{addError}</Alert> : null}
          <Field label="Email" htmlFor="member-email">
            <Input
              id="member-email"
              type="email"
              required
              autoComplete="off"
              value={addForm.email}
              onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              placeholder="operator@aurenco.id"
            />
          </Field>
          <Field label="Peran" htmlFor="member-role">
            <Select
              id="member-role"
              value={addForm.role}
              onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
            >
              {assignableRoles.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Nama (akun baru)"
              htmlFor="member-name"
              hint="Diperlukan bila email belum terdaftar."
            >
              <Input
                id="member-name"
                maxLength={120}
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                placeholder="Dina Prasetya"
              />
            </Field>
            <Field
              label="Kata sandi awal"
              htmlFor="member-password"
              hint="Minimal 8 karakter untuk akun baru."
            >
              <PasswordInput
                id="member-password"
                minLength={8}
                maxLength={256}
                autoComplete="new-password"
                value={addForm.password}
                onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                placeholder="••••••••"
              />
            </Field>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(removing)}
        onClose={() => {
          if (!busyId) setRemoving(null);
        }}
        title="Keluarkan anggota?"
        description={
          removing
            ? `${removing.user.name} (${removing.user.email}) akan kehilangan akses ke workspace ini. Akun pengguna tidak dihapus.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              className="rounded-full"
              onClick={() => setRemoving(null)}
              disabled={Boolean(busyId)}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              className="rounded-full"
              onClick={() => void removeMember()}
              disabled={Boolean(busyId)}
            >
              {busyId ? "Mengeluarkan…" : "Keluarkan anggota"}
            </Button>
          </>
        }
      >
        {removeError ? <Alert>{removeError}</Alert> : null}
      </Modal>
    </div>
  );
}
