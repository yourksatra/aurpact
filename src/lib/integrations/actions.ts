import { prisma } from "../db.ts";
import { getFonnteQuota, releaseFonnteReservation, reserveFonnteQuota } from "../dispatch/quota.ts";
import { normalizeJakartaPhone } from "../dispatch/time.ts";
import { logger, sanitizeError } from "../logging/logger.ts";
import { getFonnteEndpoint, sendFonnteMessage } from "./fonnte.ts";
import { sendGmailMessage, verifyGmailSmtp } from "./gmail-smtp.ts";
import { channelProviderMeta, paymentProviderMeta } from "./config.ts";
import { readFonnteCredentials, readGmailCredentials } from "./store.ts";

export class IntegrationActionError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const channelSelect = {
  providerKey: true,
  publicConfig: true,
  enabled: true,
  isDefault: true,
  lastTestedAt: true,
  lastTestStatus: true,
  lastError: true,
  updatedAt: true,
  encryptedSecrets: true,
  webhookSecretEncrypted: true,
} as const;

const paymentSelect = {
  providerKey: true,
  publicConfig: true,
  enabled: true,
  isDefault: true,
  lastTestedAt: true,
  lastTestStatus: true,
  lastError: true,
  updatedAt: true,
} as const;

export function serializeChannelConfig(row: {
  providerKey: string;
  publicConfig: unknown;
  enabled: boolean;
  isDefault: boolean;
  lastTestedAt: Date | null;
  lastTestStatus: string | null;
  lastError: string | null;
  updatedAt: Date;
  encryptedSecrets: string;
  webhookSecretEncrypted: string | null;
}) {
  return {
    providerKey: row.providerKey,
    publicConfig: row.publicConfig,
    enabled: row.enabled,
    isDefault: row.isDefault,
    lastTestedAt: row.lastTestedAt,
    lastTestStatus: row.lastTestStatus,
    lastError: row.lastError,
    updatedAt: row.updatedAt,
    secretConfigured: Boolean(row.encryptedSecrets),
    webhookSecretConfigured: Boolean(row.webhookSecretEncrypted),
  };
}

export async function listIntegrationSettings(workspaceId: string) {
  const [channels, payments, quota] = await Promise.all([
    prisma.channelConfig.findMany({ where: { workspaceId }, select: channelSelect }),
    prisma.paymentConfig.findMany({ where: { workspaceId }, select: paymentSelect }),
    getFonnteQuota(prisma, workspaceId),
  ]);
  return {
    channels: channels.map(serializeChannelConfig),
    payments,
    quotas: { fonnte: quota },
    providers: {
      channels: channelProviderMeta,
      payments: paymentProviderMeta,
    },
    webhooks: {
      fonnte: `/api/webhooks/fonnte/${workspaceId}`,
    },
  };
}

export async function recordChannelTest(
  workspaceId: string,
  providerKey: string,
  ok: boolean,
  error: string | null
) {
  return prisma.channelConfig.update({
    where: { workspaceId_providerKey: { workspaceId, providerKey } },
    data: {
      lastTestedAt: new Date(),
      lastTestStatus: ok ? "ok" : "failed",
      lastError: error,
    },
  });
}

export async function testChannelIntegration(input: {
  workspaceId: string;
  actorUserId: string;
  providerKey: "gmail-smtp" | "fonnte";
  target?: string;
}) {
  const { workspaceId, actorUserId, providerKey } = input;
  const started = Date.now();
  const config = await prisma.channelConfig.findUnique({
    where: { workspaceId_providerKey: { workspaceId, providerKey } },
  });
  if (!config) {
    throw new IntegrationActionError(422, "Simpan konfigurasi dan kredensial provider terlebih dahulu.");
  }

  if (providerKey === "gmail-smtp") {
    let appPassword = "";
    try {
      const creds = readGmailCredentials(config);
      appPassword = creds.appPassword;
      let message = "Koneksi dan autentikasi SMTP berhasil.";
      if (input.target) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.target)) {
          throw new IntegrationActionError(422, "Alamat email tujuan uji tidak valid.");
        }
        await sendGmailMessage({
          config: creds.publicConfig,
          appPassword,
          to: input.target,
          subject: "Tes koneksi Gmail SMTP — Aurpact",
          text: "Koneksi Gmail SMTP Aurpact berhasil. Email ini dikirim sebagai uji coba.",
          timeoutMs: 15_000,
        });
        message = "Email uji berhasil dikirim lewat Gmail SMTP.";
      } else {
        await verifyGmailSmtp({ config: creds.publicConfig, appPassword });
      }
      await recordChannelTest(workspaceId, providerKey, true, null);
      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorUserId,
          action: "integration.test_passed",
          entityType: "channel_config",
          entityId: providerKey,
          metadata: { providerKey, mode: input.target ? "message" : "connection", latencyMs: Date.now() - started },
        },
      });
      logger.info("integration.test_passed", { workspaceId, providerKey, mode: input.target ? "message" : "connection" });
      return { ok: true as const, message, latencyMs: Date.now() - started };
    } catch (error) {
      const message = error instanceof IntegrationActionError
        ? error.message
        : sanitizeError(error, [appPassword]);
      await recordChannelTest(workspaceId, providerKey, false, message);
      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorUserId,
          action: "integration.test_failed",
          entityType: "channel_config",
          entityId: providerKey,
          metadata: { providerKey, mode: input.target ? "message" : "connection", error: message },
        },
      });
      logger.warn("integration.test_failed", { workspaceId, providerKey, error: message });
      throw new IntegrationActionError(error instanceof IntegrationActionError ? error.status : 502, message);
    }
  }

  // Fonnte: test message counts toward the monthly quota only after provider acceptance.
  let token = "";
  try {
    const creds = readFonnteCredentials(config);
    token = creds.token;
  } catch (error) {
    const message = sanitizeError(error);
    await recordChannelTest(workspaceId, providerKey, false, message);
    throw new IntegrationActionError(503, message);
  }
  const target = normalizeJakartaPhone(input.target ?? "");
  if (!target || target.length < 8 || target.length > 20) {
    throw new IntegrationActionError(422, "Nomor WhatsApp tujuan uji wajib diisi dan valid (mis. 0812…).");
  }

  const reservation = await prisma.$transaction((tx) => reserveFonnteQuota(tx, workspaceId));
  if (!reservation.reserved) {
    const error = "Kuota bulanan Fonnte (1.000 pesan) habis. Uji pesan ditolak sampai periode bulan berikutnya.";
    await recordChannelTest(workspaceId, providerKey, false, error);
    throw new IntegrationActionError(429, error);
  }

  try {
    const outcome = await sendFonnteMessage({
      token,
      target,
      message: "Tes koneksi Fonnte dari Aurpact. Pesan ini dihitung dalam kuota bulanan workspace.",
      endpoint: getFonnteEndpoint(),
    });
    if (outcome.kind === "accepted") {
      const message = `Pesan uji Fonnte diterima provider (ID: ${outcome.providerMessageId}). Kuota terpakai ${reservation.used}/1000 untuk periode ${reservation.period}.`;
      await recordChannelTest(workspaceId, providerKey, true, null);
      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorUserId,
          action: "integration.test_passed",
          entityType: "channel_config",
          entityId: providerKey,
          metadata: { providerKey, mode: "message", quotaPeriod: reservation.period, quotaUsed: reservation.used, latencyMs: Date.now() - started },
        },
      });
      logger.info("integration.test_passed", { workspaceId, providerKey, mode: "message", quotaPeriod: reservation.period });
      return { ok: true as const, message, latencyMs: Date.now() - started };
    }

    if (outcome.kind === "rejected") {
      await prisma.$transaction((tx) =>
        releaseFonnteReservation(tx, workspaceId, reservation.period)
      );
      const message = sanitizeError(outcome.error, [token]);
      await recordChannelTest(workspaceId, providerKey, false, message);
      await prisma.auditLog.create({
        data: {
          workspaceId,
          actorUserId,
          action: "integration.test_failed",
          entityType: "channel_config",
          entityId: providerKey,
          metadata: { providerKey, mode: "message", error: message, quotaReleased: true },
        },
      });
      logger.warn("integration.test_failed", { workspaceId, providerKey, error: message });
      throw new IntegrationActionError(502, message);
    }

    // Ambiguous provider result: keep the quota reservation conservatively.
    const message = sanitizeError(outcome.error, [token]);
    await recordChannelTest(workspaceId, providerKey, false, `Hasil ambigu: ${message}`);
    await prisma.auditLog.create({
      data: {
        workspaceId,
        actorUserId,
        action: "integration.test_failed",
        entityType: "channel_config",
        entityId: providerKey,
        metadata: { providerKey, mode: "message", error: message, quotaReleased: false, ambiguous: true },
      },
    });
    throw new IntegrationActionError(502, `Hasil pengiriman ambigu (kuota tetap dicadangkan): ${message}`);
  } catch (error) {
    if (error instanceof IntegrationActionError) throw error;
    // Unexpected exception after reservation -> keep conservative if we cannot confirm rejection.
    const message = sanitizeError(error, [token]);
    await recordChannelTest(workspaceId, providerKey, false, message).catch(() => {});
    throw new IntegrationActionError(502, message);
  }
}

export async function setChannelEnabled(input: {
  workspaceId: string;
  actorUserId: string;
  providerKey: "gmail-smtp" | "fonnte";
  enabled: boolean;
}) {
  const config = await prisma.channelConfig.findUnique({
    where: { workspaceId_providerKey: { workspaceId: input.workspaceId, providerKey: input.providerKey } },
  });
  if (!config) throw new IntegrationActionError(422, "Simpan konfigurasi provider terlebih dahulu.");
  if (input.enabled && !config.encryptedSecrets) {
    throw new IntegrationActionError(422, "Kredensial provider belum tersimpan.");
  }
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.channelConfig.update({
      where: { workspaceId_providerKey: { workspaceId: input.workspaceId, providerKey: input.providerKey } },
      data: { enabled: input.enabled, isDefault: input.enabled },
      select: channelSelect,
    });
    await tx.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: input.enabled ? "integration.enabled" : "integration.disabled",
        entityType: "channel_config",
        entityId: input.providerKey,
        metadata: { providerKey: input.providerKey },
      },
    });
    return row;
  });
  return serializeChannelConfig(updated);
}
