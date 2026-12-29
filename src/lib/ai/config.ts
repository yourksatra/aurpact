import { z } from "zod";

export const AI_PROVIDER_KEYS = [
  "openai",
  "openrouter",
  "groq",
  "gemini",
  "ollama",
  "custom",
] as const;

export type AiProviderKey = (typeof AI_PROVIDER_KEYS)[number];

export interface AiProviderPreset {
  key: AiProviderKey;
  label: string;
  description: string;
  defaultBaseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
  hasFreeTier: boolean;
}

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    key: "openai",
    label: "OpenAI",
    description: "API resmi GPT-4o / GPT-4o-mini untuk stabilitas tinggi.",
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    requiresKey: true,
    hasFreeTier: false,
  },
  {
    key: "groq",
    label: "Groq",
    description: "Inferensi cepat kompatibel OpenAI dengan free tier untuk uji awal.",
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    requiresKey: true,
    hasFreeTier: true,
  },
  {
    key: "gemini",
    label: "Google Gemini",
    description: "Endpoint OpenAI-compatible Gemini dengan kuota gratis.",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.0-flash",
    requiresKey: true,
    hasFreeTier: true,
  },
  {
    key: "openrouter",
    label: "OpenRouter",
    description: "Satu API key untuk banyak model, termasuk model gratis.",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    requiresKey: true,
    hasFreeTier: true,
  },
  {
    key: "ollama",
    label: "Ollama (Lokal)",
    description: "100% gratis di server/mesin sendiri tanpa API key eksternal.",
    defaultBaseUrl: "http://127.0.0.1:11434/v1",
    defaultModel: "llama3.2",
    requiresKey: false,
    hasFreeTier: true,
  },
  {
    key: "custom",
    label: "Custom OpenAI-Compatible",
    description: "Endpoint kustom (vLLM, LiteLLM, Azure proxy, dll.).",
    defaultBaseUrl: "",
    defaultModel: "",
    requiresKey: false,
    hasFreeTier: false,
  },
];

export const AI_PROVIDER_MAP = new Map<AiProviderKey, AiProviderPreset>(
  AI_PROVIDER_PRESETS.map((preset) => [preset.key, preset])
);

const BLOCKED_HOSTS = new Set([
  "metadata.google.internal",
  "metadata.internal",
  "169.254.169.254",
  "100.100.100.200",
]);

function isPrivateIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export function validateAiBaseUrl(rawUrl: string, provider: AiProviderKey): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Format Base URL tidak valid." };
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) {
    return { ok: false, error: "Base URL mengarah ke host metadata internal yang diblokir." };
  }

  const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1";
  const allowLocal = provider === "ollama" || process.env.ALLOW_LOCAL_AI_URL === "1";

  if (parsed.protocol === "https:") {
    if (isPrivateIpv4(host) && !allowLocal) {
      return { ok: false, error: "Alamat IP privat tidak diizinkan untuk provider cloud." };
    }
    return { ok: true, url: trimmed };
  }

  if (parsed.protocol === "http:" && isLocal && allowLocal) {
    return { ok: true, url: trimmed };
  }

  return {
    ok: false,
    error: provider === "ollama"
      ? "Ollama lokal hanya menerima http://localhost / http://127.0.0.1 atau https://."
      : "Base URL harus memakai https://.",
  };
}

export const aiConfigInputSchema = z.object({
  provider: z.enum(AI_PROVIDER_KEYS),
  baseUrl: z.string().trim().min(1, "Base URL wajib diisi.").max(300),
  model: z.string().trim().min(1, "Nama model wajib diisi.").max(120),
  apiKey: z.string().trim().max(400).optional(),
  clearApiKey: z.boolean().optional(),
  enabled: z.boolean().default(true),
  temperature: z.number().min(0).max(2).default(0),
  timeoutMs: z.number().int().min(1000).max(30000).default(8000),
}).superRefine((value, ctx) => {
  const check = validateAiBaseUrl(value.baseUrl, value.provider);
  if (!check.ok) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["baseUrl"], message: check.error });
  }
});

export type AiConfigInput = z.infer<typeof aiConfigInputSchema>;

export function maskAiKey(key?: string | null): string | null {
  if (!key) return null;
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 6) return "••••••";
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`;
}

export function getEnvAiConfig() {
  const apiKey = process.env.LLM_API_KEY?.trim() || "";
  if (!apiKey) return null;
  return {
    source: "env" as const,
    provider: "custom" as AiProviderKey,
    baseUrl: (process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
    model: process.env.LLM_MODEL?.trim() || "gpt-4o-mini",
    apiKey,
    temperature: 0,
    timeoutMs: 8000,
  };
}
