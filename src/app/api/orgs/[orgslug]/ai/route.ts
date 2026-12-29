import { prisma } from "@/lib/db";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import {
  AI_PROVIDER_PRESETS,
  aiConfigInputSchema,
  getEnvAiConfig,
  maskAiKey,
  validateAiBaseUrl,
} from "@/lib/ai/config";
import { openIntegrationSecret, sealIntegrationSecret } from "@/lib/security/secrets";

type Context = { params: Promise<{ orgslug: string }> };

const privateResponse = { headers: { "Cache-Control": "private, no-store" } };

function buildResponse(
  record: {
    provider: string;
    baseUrl: string;
    model: string;
    encryptedApiKey: string | null;
    enabled: boolean;
    temperature: number;
    timeoutMs: number;
    lastTestedAt: Date | null;
    lastTestStatus: string | null;
    lastError: string | null;
    updatedAt: Date;
  } | null,
  workspaceId: string
) {
  const envFallback = getEnvAiConfig();
  let maskedKey: string | null = null;
  let secretConfigured = false;
  let decryptionError = false;

  if (record?.encryptedApiKey) {
    secretConfigured = true;
    try {
      maskedKey = maskAiKey(openIntegrationSecret(record.encryptedApiKey, workspaceId, "ai"));
    } catch {
      decryptionError = true;
      maskedKey = "Tersimpan (kunci enkripsi tidak cocok)";
    }
  }

  const activeSource: "database" | "env" | "none" =
    record?.enabled && (secretConfigured || record.provider === "ollama" || record.provider === "custom")
      ? "database"
      : envFallback
        ? "env"
        : "none";

  return {
    config: record
      ? {
          provider: record.provider,
          baseUrl: record.baseUrl,
          model: record.model,
          enabled: record.enabled,
          temperature: record.temperature,
          timeoutMs: record.timeoutMs,
          secretConfigured,
          maskedKey,
          decryptionError,
          lastTestedAt: record.lastTestedAt,
          lastTestStatus: record.lastTestStatus,
          lastError: record.lastError,
          updatedAt: record.updatedAt,
        }
      : null,
    activeSource,
    envFallback: envFallback
      ? {
          configured: true,
          baseUrl: envFallback.baseUrl,
          model: envFallback.model,
          maskedKey: maskAiKey(envFallback.apiKey),
        }
      : { configured: false, baseUrl: null, model: null, maskedKey: null },
    presets: AI_PROVIDER_PRESETS,
  };
}

export async function GET(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId) => {
      const record = await prisma.aiConfig.findUnique({ where: { workspaceId } });
      return Response.json(buildResponse(record, workspaceId), privateResponse);
    },
    "admin"
  );
}

export async function PUT(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId, actorUserId) => {
      const parsed = aiConfigInputSchema.parse(await request.json());
      const checkedUrl = validateAiBaseUrl(parsed.baseUrl, parsed.provider);
      if (!checkedUrl.ok) throw new CatalogError(400, checkedUrl.error);

      const existing = await prisma.aiConfig.findUnique({ where: { workspaceId } });
      let encryptedApiKey: string | null = existing?.encryptedApiKey ?? null;

      if (parsed.clearApiKey) {
        encryptedApiKey = null;
      } else if (parsed.apiKey && parsed.apiKey.trim().length > 0) {
        try {
          encryptedApiKey = sealIntegrationSecret(parsed.apiKey.trim(), workspaceId, "ai");
        } catch {
          throw new CatalogError(
            503,
            "INTEGRATION_ENCRYPTION_KEY belum diatur (64 karakter hex). Simpan key di .env atau atur encryption key di server."
          );
        }
      }

      const saved = await prisma.$transaction(async (tx) => {
        const record = await tx.aiConfig.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            provider: parsed.provider,
            baseUrl: checkedUrl.url,
            model: parsed.model,
            encryptedApiKey,
            enabled: parsed.enabled,
            temperature: parsed.temperature,
            timeoutMs: parsed.timeoutMs,
          },
          update: {
            provider: parsed.provider,
            baseUrl: checkedUrl.url,
            model: parsed.model,
            encryptedApiKey,
            enabled: parsed.enabled,
            temperature: parsed.temperature,
            timeoutMs: parsed.timeoutMs,
            lastTestStatus: null,
            lastError: null,
          },
        });
        await tx.auditLog.create({
          data: {
            workspaceId,
            actorUserId,
            action: "ai.settings_saved",
            entityType: "ai_config",
            entityId: parsed.provider,
            metadata: { model: parsed.model, enabled: parsed.enabled, keyUpdated: Boolean(parsed.apiKey) },
          },
        });
        return record;
      });

      return Response.json(buildResponse(saved, workspaceId), privateResponse);
    },
    "admin"
  );
}
