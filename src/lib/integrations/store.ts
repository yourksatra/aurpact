import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import {
  isChannelProvider,
  isPaymentProvider,
  parseChannelPublicConfig,
  parsePaymentPublicConfig,
} from "./config.ts";
import { openIntegrationSecret } from "../security/secrets.ts";
import type { GmailPublicConfig, FonntePublicConfig, ManualTransferPublicConfig } from "./config.ts";

export class IntegrationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface LoadedChannelConfig {
  workspaceId: string;
  providerKey: string;
  publicConfig: unknown;
  encryptedSecrets: string;
  webhookSecretEncrypted: string | null;
  enabled: boolean;
  lastTestedAt: Date | null;
  lastTestStatus: string | null;
  lastError: string | null;
}

export async function loadChannelConfig(
  workspaceId: string,
  providerKey: string,
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  if (!isChannelProvider(providerKey)) {
    throw new IntegrationError(404, "Provider channel tidak tersedia.");
  }
  return db.channelConfig.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
}

export function readChannelSecret(
  config: { workspaceId: string; providerKey: string; encryptedSecrets: string }
) {
  try {
    return openIntegrationSecret(config.encryptedSecrets, config.workspaceId, config.providerKey);
  } catch {
    throw new IntegrationError(503, "Kredensial channel tidak dapat dibuka. Periksa INTEGRATION_ENCRYPTION_KEY atau simpan ulang kredensial.");
  }
}

export function readGmailCredentials(config: {
  workspaceId: string;
  providerKey: string;
  publicConfig: unknown;
  encryptedSecrets: string;
}) {
  const publicConfig = parseChannelPublicConfig("gmail-smtp", config.publicConfig);
  const appPassword = readChannelSecret(config);
  return { publicConfig, appPassword };
}

export function readFonnteCredentials(config: {
  workspaceId: string;
  providerKey: string;
  publicConfig: unknown;
  encryptedSecrets: string;
}) {
  parseChannelPublicConfig("fonnte", config.publicConfig);
  const token = readChannelSecret(config);
  return { token };
}

export function readWebhookSecret(config: {
  workspaceId: string;
  providerKey: string;
  webhookSecretEncrypted: string | null;
}) {
  if (!config.webhookSecretEncrypted) return null;
  try {
    return openIntegrationSecret(
      config.webhookSecretEncrypted,
      config.workspaceId,
      `${config.providerKey}:webhook`
    );
  } catch {
    throw new IntegrationError(503, "Secret webhook tidak dapat dibuka.");
  }
}

export async function findActiveChannelProvider(
  workspaceId: string,
  channel: "email" | "whatsapp",
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  const providerKey = channel === "email" ? "gmail-smtp" : "fonnte";
  const config = await db.channelConfig.findFirst({
    where: { workspaceId, providerKey, enabled: true },
    select: { providerKey: true },
  });
  return config?.providerKey ?? null;
}

export async function loadActiveGmailConfig(workspaceId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  const config = await db.channelConfig.findUnique({
    where: { workspaceId_providerKey: { workspaceId, providerKey: "gmail-smtp" } },
  });
  if (!config || !config.enabled) return null;
  const publicConfig = parseChannelPublicConfig("gmail-smtp", config.publicConfig);
  const appPassword = readChannelSecret(config);
  return { config, publicConfig, appPassword };
}

export async function loadActiveFonnteConfig(workspaceId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  const config = await db.channelConfig.findUnique({
    where: { workspaceId_providerKey: { workspaceId, providerKey: "fonnte" } },
  });
  if (!config || !config.enabled) return null;
  parseChannelPublicConfig("fonnte", config.publicConfig);
  const token = readChannelSecret(config);
  return { config, token };
}

export async function loadActiveManualTransferConfig(
  workspaceId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  if (!isPaymentProvider("manual-bank-transfer")) return null;
  const config = await db.paymentConfig.findUnique({
    where: { workspaceId_providerKey: { workspaceId, providerKey: "manual-bank-transfer" } },
  });
  if (!config || !config.enabled) return null;
  const publicConfig: ManualTransferPublicConfig = parsePaymentPublicConfig(
    "manual-bank-transfer",
    config.publicConfig
  );
  return { config, publicConfig };
}

export type { GmailPublicConfig, FonntePublicConfig, ManualTransferPublicConfig };
