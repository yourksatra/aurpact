const SENSITIVE_KEY = /(password|passwd|secret|token|authorization|cookie|api[_-]?key|credential|private[_-]?key|encrypted|refresh)/i;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const QUERY_SECRET = /([?&](?:token|secret|key|api_key)=)[^&\s]+/gi;

export function redactText(value: string) {
  return value.replace(BEARER, "Bearer [REDACTED]").replace(QUERY_SECRET, "$1[REDACTED]");
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactText(value).slice(0, 600);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) return sanitizeError(value);
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(item, depth + 1),
      ])
    );
  }
  return String(value);
}

export function sanitizeError(error: unknown, secrets: string[] = []) {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "Kesalahan tidak dikenal.";
  let clean = raw.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  for (const secret of secrets) {
    if (secret && secret.length >= 4) clean = clean.split(secret).join("[REDACTED]");
  }
  clean = redactText(clean);
  return clean.slice(0, 280) || "Kesalahan tidak dikenal.";
}

type LogLevel = "info" | "warn" | "error";

function write(level: LogLevel, event: string, fields?: Record<string, unknown>) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(fields ? (redact(fields) as Record<string, unknown>) : {}),
  };
  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (event: string, fields?: Record<string, unknown>) => write("info", event, fields),
  warn: (event: string, fields?: Record<string, unknown>) => write("warn", event, fields),
  error: (event: string, fields?: Record<string, unknown>) => write("error", event, fields),
};
