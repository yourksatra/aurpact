import type { ZodType } from "zod";
import { getEnvAiConfig, type AiProviderKey, validateAiBaseUrl } from "./config.ts";

export interface ResolvedAiRuntime {
  source: "database" | "env";
  provider: AiProviderKey;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  timeoutMs: number;
}

export async function resolveRuntimeConfig(workspaceId?: string): Promise<ResolvedAiRuntime | null> {
  if (workspaceId) {
    try {
      const [{ prisma }, { openIntegrationSecret }] = await Promise.all([
        import("../db.ts"),
        import("../security/secrets.ts"),
      ]);
      const record = await prisma.aiConfig.findUnique({ where: { workspaceId } });
      if (record?.enabled) {
        const provider = record.provider as AiProviderKey;
        const urlCheck = validateAiBaseUrl(record.baseUrl, provider);
        if (urlCheck.ok) {
          let apiKey = "";
          if (record.encryptedApiKey) {
            apiKey = openIntegrationSecret(record.encryptedApiKey, workspaceId, "ai");
          }
          if (apiKey || provider === "ollama" || provider === "custom") {
            return {
              source: "database",
              provider,
              baseUrl: urlCheck.url,
              model: record.model,
              apiKey,
              temperature: record.temperature,
              timeoutMs: record.timeoutMs,
            };
          }
        }
      }
    } catch {
      // Fall back cleanly to .env when DB/key is unavailable.
    }
  }
  return getEnvAiConfig();
}

export async function structuredReply<T>(
  instruction: string,
  input: unknown,
  schema: ZodType<T>,
  options?: { workspaceId?: string }
): Promise<T | null> {
  const config = await resolveRuntimeConfig(options?.workspaceId);
  if (!config) return null;

  try {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (config.apiKey) headers.authorization = `Bearer ${config.apiKey}`;

    const response = await fetch(`${config.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(config.timeoutMs),
      body: JSON.stringify({
        model: config.model,
        temperature: config.temperature,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instruction },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return null;
    const parsed = schema.safeParse(JSON.parse(content));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
