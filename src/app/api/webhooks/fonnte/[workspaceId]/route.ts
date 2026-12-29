import { prisma } from "@/lib/db";
import {
  FonnteWebhookError,
  parseFonnteWebhookPayload,
  processFonnteWebhookEvent,
  timingSafeSecretEqual,
} from "@/lib/integrations/fonnte-webhook";
import { logger, sanitizeError } from "@/lib/logging/logger";
import { openIntegrationSecret } from "@/lib/security/secrets";

type Context = { params: Promise<{ workspaceId: string }> };

const MAX_BODY = 100_000;

export async function POST(request: Request, context: Context) {
  const { workspaceId } = await context.params;
  try {
    const config = await prisma.channelConfig.findUnique({
      where: { workspaceId_providerKey: { workspaceId, providerKey: "fonnte" } },
      select: { workspaceId: true, providerKey: true, webhookSecretEncrypted: true },
    });
    if (!config || !config.webhookSecretEncrypted) {
      return Response.json({ error: "Webhook Fonnte belum dikonfigurasi." }, { status: 404 });
    }

    let expected: string;
    try {
      expected = openIntegrationSecret(
        config.webhookSecretEncrypted,
        config.workspaceId,
        "fonnte:webhook"
      );
    } catch {
      logger.error("webhook.secret_unreadable", { workspaceId });
      return Response.json({ error: "Secret webhook tidak dapat dibuka." }, { status: 503 });
    }

    const url = new URL(request.url);
    const provided =
      url.searchParams.get("secret") ??
      request.headers.get("x-webhook-secret") ??
      "";
    if (!timingSafeSecretEqual(provided, expected)) {
      logger.warn("webhook.secret_invalid", { workspaceId });
      return Response.json({ error: "Secret webhook tidak valid." }, { status: 401 });
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY) {
      return Response.json({ error: "Payload webhook terlalu besar." }, { status: 413 });
    }
    const payload = parseFonnteWebhookPayload(raw, request.headers.get("content-type") ?? "");
    const result = await processFonnteWebhookEvent({ workspaceId, payload });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof FonnteWebhookError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    logger.error("webhook.route_failed", { workspaceId, error: sanitizeError(error) });
    return Response.json({ error: "Webhook gagal diproses." }, { status: 500 });
  }
}
