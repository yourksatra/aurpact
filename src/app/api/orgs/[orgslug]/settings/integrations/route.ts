import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import {
  IntegrationActionError,
  listIntegrationSettings,
  serializeChannelConfig,
  setChannelEnabled,
  testChannelIntegration,
} from "@/lib/integrations/actions";
import { integrationActionInput, integrationConfigInput } from "@/lib/integrations/config";
import { sealIntegrationSecret } from "@/lib/security/secrets";

type Context = { params: Promise<{ orgslug: string }> };

const privateResponse = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId) => {
      const settings = await listIntegrationSettings(workspaceId);
      return Response.json(settings, privateResponse);
    },
    "admin"
  );
}

export async function PUT(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId, actorUserId) => {
      const input = integrationConfigInput.parse(await request.json());
      const { providerKey, publicConfig } = input;

      if (input.providerKey === "manual-bank-transfer") {
        const payment = await prisma.$transaction(async (tx) => {
          const saved = await tx.paymentConfig.upsert({
            where: { workspaceId_providerKey: { workspaceId, providerKey } },
            create: { workspaceId, providerKey, publicConfig, enabled: true, isDefault: true },
            update: { publicConfig, enabled: true, isDefault: true, lastError: null },
          });
          await tx.auditLog.create({
            data: {
              workspaceId,
              actorUserId,
              action: "integration.settings_saved",
              entityType: "payment_config",
              entityId: providerKey,
              metadata: { providerKey, enabled: true },
            },
          });
          return saved;
        });
        return Response.json({ settings: payment }, privateResponse);
      }

      const where = { workspaceId_providerKey: { workspaceId, providerKey } };
      const existing = await prisma.channelConfig.findUnique({ where });
      let encryptedSecrets = existing?.encryptedSecrets;

      if ("secret" in input && input.secret !== undefined) {
        try {
          encryptedSecrets = sealIntegrationSecret(input.secret, workspaceId, providerKey);
        } catch {
          throw new CatalogError(
            503,
            "INTEGRATION_ENCRYPTION_KEY belum diatur (64 karakter heksadesimal) atau tidak valid."
          );
        }
      }
      if (!encryptedSecrets) {
        throw new CatalogError(
          422,
          providerKey === "gmail-smtp"
            ? "App Password Gmail (16 karakter) wajib diisi saat pertama menyimpan."
            : "Token Fonnte wajib diisi saat pertama menyimpan."
        );
      }

      let webhookSecretEncrypted = existing?.webhookSecretEncrypted ?? null;
      let webhookSecretUpdated = false;
      if ("webhookSecret" in input && input.webhookSecret !== undefined) {
        try {
          webhookSecretEncrypted = sealIntegrationSecret(
            input.webhookSecret,
            workspaceId,
            `${providerKey}:webhook`
          );
          webhookSecretUpdated = true;
        } catch {
          throw new CatalogError(
            503,
            "INTEGRATION_ENCRYPTION_KEY belum diatur (64 karakter heksadesimal) atau tidak valid."
          );
        }
      }

      const channel = await prisma.$transaction(async (tx) => {
        const saved = await tx.channelConfig.upsert({
          where,
          create: {
            workspaceId,
            providerKey,
            publicConfig,
            encryptedSecrets,
            webhookSecretEncrypted,
            enabled: false,
            isDefault: false,
          },
          update: {
            publicConfig,
            encryptedSecrets,
            ...(webhookSecretUpdated ? { webhookSecretEncrypted } : {}),
            enabled: false,
            isDefault: false,
            lastTestedAt: null,
            lastTestStatus: null,
            lastError: null,
          },
        });
        await tx.auditLog.create({
          data: {
            workspaceId,
            actorUserId,
            action: "integration.settings_saved",
            entityType: "channel_config",
            entityId: providerKey,
            metadata: {
              providerKey,
              credentialsUpdated: "secret" in input && input.secret !== undefined,
              webhookSecretUpdated,
            },
          },
        });
        return saved;
      });
      return Response.json({ settings: serializeChannelConfig(channel) }, privateResponse);
    },
    "admin"
  );
}

export async function POST(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId, actorUserId) => {
      const input = integrationActionInput.parse(await request.json());
      try {
        if (input.action === "test") {
          const result = await testChannelIntegration({
            workspaceId,
            actorUserId,
            providerKey: input.providerKey,
            target: input.target,
          });
          return Response.json(result, privateResponse);
        }
        if (input.action === "enable" || input.action === "disable") {
          const settings = await setChannelEnabled({
            workspaceId,
            actorUserId,
            providerKey: input.providerKey,
            enabled: input.action === "enable",
          });
          return Response.json({ settings }, privateResponse);
        }
        throw new CatalogError(400, "Aksi integrasi tidak dikenali.");
      } catch (error) {
        if (error instanceof IntegrationActionError) {
          throw new CatalogError(error.status, error.message);
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
          throw new CatalogError(409, "Perubahan bertentangan dengan data tersimpan. Coba lagi.");
        }
        throw error;
      }
    },
    "admin"
  );
}
