import { sanitizeError } from "../logging/logger.ts";

export const FONNTE_ENDPOINT = "https://api.fonnte.com/send";
export const FONNTE_MONTHLY_LIMIT = 1000;

/** Production always uses the official endpoint; local mock allowed only outside production. */
export function getFonnteEndpoint() {
  const custom = process.env.FONNTE_API_URL?.trim();
  if (custom && process.env.NODE_ENV !== "production") return custom;
  return FONNTE_ENDPOINT;
}

export type FonnteOutcome =
  | { kind: "accepted"; providerMessageId: string }
  | { kind: "rejected"; error: string; retryable: boolean }
  | { kind: "ambiguous"; error: string };

export interface FonnteSendInput {
  token: string;
  target: string;
  message: string;
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function readProviderId(payload: Record<string, unknown>) {
  const candidates = [payload.id, payload.message_id, payload.msgId, payload.requestid];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim().slice(0, 200);
    if (typeof candidate === "number" && Number.isFinite(candidate)) return String(candidate);
    if (Array.isArray(candidate) && candidate.length > 0) {
      const first = candidate[0];
      if (typeof first === "string" && first.trim()) return first.trim().slice(0, 200);
      if (typeof first === "number" && Number.isFinite(first)) return String(first);
    }
  }
  return null;
}

function readReason(payload: Record<string, unknown>) {
  for (const key of ["reason", "detail", "message", "error"]) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 280);
  }
  return "Provider menolak permintaan.";
}

export function interpretFonnteResponse(status: number, payload: unknown): FonnteOutcome {
  const object = payload && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;

  if (status >= 200 && status < 300) {
    if (!object) {
      return { kind: "ambiguous", error: "Respons provider tidak dapat diverifikasi." };
    }
    if (object.status === false) {
      const reason = readReason(object);
      const retryable = /(limit|sibuk|busy|try again|coba lagi|timeout)/i.test(reason);
      return { kind: "rejected", error: `Fonnte menolak: ${reason}`, retryable };
    }
    const id = readProviderId(object);
    if (object.status === true || id) {
      return { kind: "accepted", providerMessageId: id ?? "fonnte_accepted" };
    }
    return { kind: "ambiguous", error: "Respons Fonnte tidak menyatakan status pengiriman." };
  }

  if (status === 429 || status === 408) {
    const reason = object ? readReason(object) : `HTTP ${status}`;
    return { kind: "rejected", error: `Fonnte menolak sementara: ${reason}`, retryable: true };
  }
  if (status >= 400 && status < 500) {
    const reason = object ? readReason(object) : `HTTP ${status}`;
    return { kind: "rejected", error: `Fonnte menolak (${status}): ${reason}`, retryable: false };
  }
  return { kind: "ambiguous", error: `Status provider ambigu (HTTP ${status}).` };
}

export async function sendFonnteMessage(input: FonnteSendInput): Promise<FonnteOutcome> {
  const token = input.token.trim();
  const target = input.target.trim();
  const message = input.message;
  if (!token || /\s/.test(token)) {
    return { kind: "rejected", error: "Token Fonnte tidak valid.", retryable: false };
  }
  if (!target || !message.trim()) {
    return { kind: "rejected", error: "Nomor tujuan dan pesan wajib diisi.", retryable: false };
  }

  const body = new URLSearchParams({ target, message });
  try {
    const response = await (input.fetchImpl ?? fetch)(input.endpoint ?? getFonnteEndpoint(), {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(input.timeoutMs ?? 15_000),
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    return interpretFonnteResponse(response.status, payload);
  } catch (error) {
    return {
      kind: "ambiguous",
      error: `Hasil pengiriman Fonnte ambigu: ${sanitizeError(error, [token])}`,
    };
  }
}
