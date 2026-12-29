import { prisma } from "../db.ts";
import { loadActiveGmailConfig } from "../integrations/store.ts";
import { sendGmailMessage } from "../integrations/gmail-smtp.ts";
import { logger, sanitizeError } from "../logging/logger.ts";

export type AuthMailType = "email_verify" | "password_reset" | "magic_login";

export interface AuthMailInput {
  workspaceId?: string | null;
  to: string;
  name?: string | null;
  type: AuthMailType;
  token: string;
}

function appBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const base = configured || "http://localhost:3000";
  return base.replace(/\/+$/, "");
}

export function authActionUrl(type: AuthMailType, token: string) {
  const encoded = encodeURIComponent(token);
  if (type === "password_reset") return `${appBaseUrl()}/reset?token=${encoded}`;
  if (type === "magic_login") return `${appBaseUrl()}/magic?token=${encoded}`;
  return `${appBaseUrl()}/verify-email?token=${encoded}`;
}

function mailContent(type: AuthMailType, name: string | null, token: string) {
  const url = authActionUrl(type, token);
  const greeting = name?.trim() ? `Halo ${name.trim()},` : "Halo,";
  if (type === "password_reset") {
    return {
      subject: "Reset kata sandi Aurpact",
      text: `${greeting}\n\nKami menerima permintaan reset kata sandi akun Aurpact Anda.\nBuka tautan berikut (berlaku 30 menit):\n${url}\n\nAbaikan email ini jika Anda tidak merasa memintanya.`,
    };
  }
  if (type === "magic_login") {
    return {
      subject: "Tautan masuk Aurpact",
      text: `${greeting}\n\nBuka tautan berikut untuk masuk ke workspace Aurpact (berlaku 30 menit):\n${url}\n\nAbaikan email ini jika Anda tidak merasa memintanya.`,
    };
  }
  return {
    subject: "Verifikasi alamat email Aurpact",
    text: `${greeting}\n\nBuka tautan berikut untuk memverifikasi alamat email Anda (berlaku 30 menit):\n${url}\n\nAbaikan email ini jika Anda tidak merasa mendaftar.`,
  };
}

async function resolveWorkspaceId(workspaceId?: string | null) {
  if (workspaceId) return workspaceId;
  const slug = process.env.DEFAULT_WORKSPACE_SLUG?.trim() || "aurenco-core";
  const workspace = await prisma.workspace.findUnique({ where: { slug }, select: { id: true } });
  if (workspace) return workspace.id;
  const fallback = await prisma.workspace.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return fallback?.id ?? null;
}

export async function sendAuthEmail(input: AuthMailInput): Promise<{
  delivery: "sent" | "failed" | "unconfigured";
}> {
  let workspaceId: string | null = null;
  try {
    workspaceId = await resolveWorkspaceId(input.workspaceId);
    if (!workspaceId) {
      logger.warn("mail.no_workspace", { type: input.type });
      return { delivery: "unconfigured" };
    }
    const loaded = await loadActiveGmailConfig(workspaceId);
    if (!loaded) {
      logger.warn("mail.gmail_not_active", { workspaceId, type: input.type });
      await prisma.auditLog.create({
        data: {
          workspaceId,
          action: "auth.email_unconfigured",
          entityType: "auth_email",
          entityId: input.type,
          metadata: { delivery: "unconfigured" },
        },
      }).catch(() => {});
      return { delivery: "unconfigured" };
    }
    const content = mailContent(input.type, input.name ?? null, input.token);
    await sendGmailMessage({
      config: loaded.publicConfig,
      appPassword: loaded.appPassword,
      to: input.to,
      subject: content.subject,
      text: content.text,
      timeoutMs: 15_000,
    });
    await prisma.auditLog.create({
      data: {
        workspaceId,
        action: "auth.email_sent",
        entityType: "auth_email",
        entityId: input.type,
        metadata: { delivery: "sent" },
      },
    }).catch(() => {});
    return { delivery: "sent" };
  } catch (error) {
    const message = sanitizeError(error);
    logger.error("mail.auth_delivery_failed", {
      workspaceId,
      type: input.type,
      error: message,
    });
    if (workspaceId) {
      await prisma.auditLog.create({
        data: {
          workspaceId,
          action: "auth.email_failed",
          entityType: "auth_email",
          entityId: input.type,
          metadata: { delivery: "failed", error: message },
        },
      }).catch(() => {});
      await prisma.channelConfig.updateMany({
        where: { workspaceId, providerKey: "gmail-smtp" },
        data: { lastError: `Pengiriman email auth gagal: ${message}` },
      }).catch(() => {});
    }
    return { delivery: "failed" };
  }
}
