"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type WorkspaceRole = "owner" | "admin" | "operator" | "viewer";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export interface AuthSession {
  user: AuthUser;
  workspaces: WorkspaceSummary[];
  currentWorkspace: WorkspaceSummary | null;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export type AuthEmailDelivery = "sent" | "failed" | "unconfigured";

export interface AuthResult {
  ok: boolean;
  error?: string;
  debugToken?: string;
  delivery?: AuthEmailDelivery;
}

interface AuthContextValue {
  session: AuthSession | null;
  status: AuthStatus;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<AuthSession | null>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  resetPassword: (token: string, password: string) => Promise<AuthResult>;
  verifyEmail: (token?: string) => Promise<AuthResult>;
  requestMagicLink: (email: string) => Promise<AuthResult>;
  redeemMagicLink: (token: string) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const AUTH_CHANNEL = "aurpact_auth_sync";

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json();
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function errorMessage(data: Record<string, unknown>, fallback: string) {
  return typeof data.error === "string" && data.error ? data.error : fallback;
}

function debugTokenFrom(data: Record<string, unknown>) {
  return typeof data.debugToken === "string" ? data.debugToken : undefined;
}

function deliveryFrom(data: Record<string, unknown>): AuthEmailDelivery | undefined {
  const value = data.delivery;
  if (value === "sent" || value === "failed" || value === "unconfigured") return value;
  return undefined;
}

/**
 * Fetch wrapper for workspace APIs. On 401 it tries one silent refresh before
 * giving up, so a rotated access token never logs the user out mid-session.
 */
export async function apiFetch(input: string, init?: RequestInit) {
  const send = () => fetch(input, { credentials: "same-origin", ...init });
  let res = await send();
  if (res.status === 401 && !input.startsWith("/api/auth/")) {
    const refreshed = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
    });
    if (refreshed.ok) res = await send();
  }
  return res;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const channelRef = useRef<BroadcastChannel | null>(null);
  const mountedRef = useRef(true);

  const loadSession = useCallback(async (): Promise<AuthSession | null> => {
    try {
      let res = await fetch("/api/auth/session", { credentials: "same-origin" });
      if (res.status === 401 || res.status === 403) {
        const refreshed = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "same-origin",
        });
        if (refreshed.ok) {
          res = await fetch("/api/auth/session", { credentials: "same-origin" });
        }
      }
      if (res.ok) {
        const data = (await readJson(res)) as unknown as AuthSession;
        if (data && data.user) {
          if (mountedRef.current) {
            setSession(data);
            setStatus("authenticated");
          }
          return data;
        }
      }
    } catch {
      // Network failure is treated as unauthenticated until the next attempt.
    }
    if (mountedRef.current) {
      setSession(null);
      setStatus("unauthenticated");
    }
    return null;
  }, []);

  const notifyPeers = useCallback(() => {
    try {
      channelRef.current?.postMessage({ type: "auth-changed", at: Date.now() });
    } catch {
      // BroadcastChannel can be unavailable in private/embedded contexts.
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadSession();

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(AUTH_CHANNEL);
      channel.onmessage = () => {
        void loadSession();
      };
      channelRef.current = channel;
    }

    return () => {
      mountedRef.current = false;
      channel?.close();
      channelRef.current = null;
    };
  }, [loadSession]);

  const request = useCallback(
    async (
      input: string,
      init: RequestInit,
      fallback: string
    ): Promise<AuthResult> => {
      try {
        const res = await fetch(input, {
          credentials: "same-origin",
          headers: { "content-type": "application/json", ...(init.headers ?? {}) },
          ...init,
        });
        const data = await readJson(res);
        if (!res.ok) return { ok: false, error: errorMessage(data, fallback) };
        return {
          ok: true,
          debugToken: debugTokenFrom(data),
          delivery: deliveryFrom(data),
        };
      } catch {
        return { ok: false, error: "Tidak dapat terhubung ke server. Coba lagi." };
      }
    },
    []
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const result = await request(
        "/api/auth/login",
        { method: "POST", body: JSON.stringify({ email, password }) },
        "Tidak dapat masuk. Periksa email dan kata sandi."
      );
      if (!result.ok) return result;
      await loadSession();
      notifyPeers();
      return result;
    },
    [loadSession, notifyPeers, request]
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      const result = await request(
        "/api/signup",
        { method: "POST", body: JSON.stringify({ name, email, password }) },
        "Pendaftaran gagal. Coba lagi."
      );
      if (!result.ok) return result;
      await loadSession();
      notifyPeers();
      return result;
    },
    [loadSession, notifyPeers, request]
  );

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // Clear local state even if the revocation call failed.
    }
    if (mountedRef.current) {
      setSession(null);
      setStatus("unauthenticated");
    }
    notifyPeers();
  }, [notifyPeers]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
      if (res.ok) return await loadSession();
      if (res.status === 401 || res.status === 403) {
        if (mountedRef.current) {
          setSession(null);
          setStatus("unauthenticated");
        }
        return null;
      }
    } catch {
      // Keep current state on transient network errors.
    }
    return loadSession();
  }, [loadSession]);

  const requestPasswordReset = useCallback(
    (email: string) =>
      request(
        "/api/auth/forgot",
        { method: "POST", body: JSON.stringify({ email }) },
        "Permintaan reset gagal. Coba lagi."
      ),
    [request]
  );

  const resetPassword = useCallback(
    (token: string, password: string) =>
      request(
        "/api/auth/reset",
        { method: "POST", body: JSON.stringify({ token, password }) },
        "Kata sandi gagal diperbarui. Tautan mungkin sudah kedaluwarsa."
      ),
    [request]
  );

  const verifyEmail = useCallback(
    async (token?: string): Promise<AuthResult> => {
      const result = await request(
        "/api/auth/verify-email",
        { method: "POST", body: JSON.stringify(token ? { token } : {}) },
        "Verifikasi email gagal. Coba lagi."
      );
      if (result.ok && token) await loadSession();
      return result;
    },
    [loadSession, request]
  );

  const requestMagicLink = useCallback(
    (email: string) =>
      request(
        "/api/auth/magic-link",
        { method: "POST", body: JSON.stringify({ email }) },
        "Tautan masuk gagal dibuat. Coba lagi."
      ),
    [request]
  );

  const redeemMagicLink = useCallback(
    async (token: string): Promise<AuthResult> => {
      try {
        const res = await fetch(
          `/api/auth/magic-link?token=${encodeURIComponent(token)}`,
          { credentials: "same-origin" }
        );
        const data = await readJson(res);
        if (!res.ok) {
          return {
            ok: false,
            error: errorMessage(data, "Tautan masuk tidak valid atau kedaluwarsa."),
          };
        }
        const next = await loadSession();
        notifyPeers();
        return next
          ? { ok: true }
          : { ok: false, error: "Sesi gagal dibuat. Coba masuk ulang." };
      } catch {
        return { ok: false, error: "Tidak dapat terhubung ke server. Coba lagi." };
      }
    },
    [loadSession, notifyPeers]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      status,
      signIn,
      signUp,
      signOut,
      refreshSession,
      requestPasswordReset,
      resetPassword,
      verifyEmail,
      requestMagicLink,
      redeemMagicLink,
    }),
    [
      session,
      status,
      signIn,
      signUp,
      signOut,
      refreshSession,
      requestPasswordReset,
      resetPassword,
      verifyEmail,
      requestMagicLink,
      redeemMagicLink,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  return context;
}

export const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 0,
  operator: 1,
  admin: 2,
  owner: 3,
};

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: "Owner",
  admin: "Admin",
  operator: "Operator",
  viewer: "Viewer",
};
