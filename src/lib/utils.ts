import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number, currency = "IDR") {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Browser URL prefix for dashboard links: /dash in single mode, direct /orgs/[slug] otherwise. */
export function dashBasePath(pathname: string, orgslug: string) {
  const direct = `/orgs/${orgslug}`;
  return pathname === direct || pathname.startsWith(`${direct}/`) ? direct : "/dash";
}

export async function apiError(res: Response, fallback: string) {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && "error" in data) {
      const error = (data as { error?: unknown }).error;
      if (typeof error === "string" && error) return error;
    }
  } catch {
    // Non-JSON error response (e.g. network proxy).
  }
  return fallback;
}
