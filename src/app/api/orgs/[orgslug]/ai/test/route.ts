import { prisma } from "@/lib/db";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import { getEnvAiConfig, type AiProviderKey, validateAiBaseUrl } from "@/lib/ai/config";
import { openIntegrationSecret } from "@/lib/security/secrets";

type Context = { params: Promise<{ orgslug: string }> };

const privateResponse = { headers: { "Cache-Control": "private, no-store" } };

export async function POST(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId, actorUserId) => {
      const record = await prisma.aiConfig.findUnique({ where: { workspaceId } });
      const envFallback = getEnvAiConfig();

      let baseUrl = "";
      let model = "";
      let apiKey = "";
      let timeoutMs = 8000;
      let source: "database" | "env" = "database";

      if (record) {
        const provider = record.provider as AiProviderKey;
        const checked = validateAiBaseUrl(record.baseUrl, provider);
        if (!checked.ok) throw new CatalogError(400, checked.error);
        baseUrl = checked.url;
        model = record.model;
        timeoutMs = record.timeoutMs;
        if (record.encryptedApiKey) {
          try {
            apiKey = openIntegrationSecret(record.encryptedApiKey, workspaceId, "ai");
          } catch {
            throw new CatalogError(500, "Gagal mendekripsi API key tersimpan. Periksa INTEGRATION_ENCRYPTION_KEY.");
          }
        }
        if (!apiKey && provider !== "ollama" && provider !== "custom") {
          if (envFallback) {
            baseUrl = envFallback.baseUrl;
            model = envFallback.model;
            apiKey = envFallback.apiKey;
            source = "env";
          } else {
            throw new CatalogError(400, "API key belum dikonfigurasi untuk provider ini.");
          }
        }
      } else if (envFallback) {
        baseUrl = envFallback.baseUrl;
        model = envFallback.model;
        apiKey = envFallback.apiKey;
        source = "env";
      } else {
        throw new CatalogError(400, "Belum ada konfigurasi AI di database maupun .env.");
      }

      const start = Date.now();
      let ok = false;
      let statusLabel = "failed";
      let errorMessage: string | null = null;
      let sampleReply: string | null = null;

      try {
        const headers: Record<string, string> = { "content-type": "application/json" };
        if (apiKey) headers.authorization = `Bearer ${apiKey}`;

        const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
          method: "POST",
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            model,
            temperature: 0,
            max_tokens: 24,
            messages: [
              { role: "system", content: "Balas singkat: OK" },
              { role: "user", content: "Tes koneksi Aurpact." },
            ],
          }),
        });

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          errorMessage = `Provider menolak permintaan (HTTP ${res.status})${text ? `: ${text.slice(0, 140)}` : ""}`;
        } else {
          const json = await res.json();
          const content = json?.choices?.[0]?.message?.content;
          ok = true;
          statusLabel = "ok";
          sampleReply = typeof content === "string" ? content.slice(0, 120) : "Terhubung";
        }
      } catch (err) {
        errorMessage = err instanceof Error ? err.message.slice(0, 160) : "Gagal menghubungi endpoint AI.";
      }

      const latencyMs = Date.now() - start;

      if (record && source === "database") {
        await prisma.aiConfig.update({
          where: { workspaceId },
          data: {
            lastTestedAt: new Date(),
            lastTestStatus: statusLabel,
            lastError: errorMessage,
          },
        });
      }

      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorUserId,
          action: ok ? "ai.test_passed" : "ai.test_failed",
          entityType: "ai_config",
          entityId: record?.provider ?? "env",
          metadata: { source, model, latencyMs, ok },
        },
      });

      return Response.json(
        { ok, source, model, latencyMs, sampleReply, error: errorMessage },
        { status: ok ? 200 : 502, ...privateResponse }
      );
    },
    "admin"
  );
}
