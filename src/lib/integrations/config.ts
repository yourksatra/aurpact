import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const singleLine = (max: number) => text(max).regex(/^[^\r\n]+$/);

export const CHANNEL_PROVIDERS = ["gmail-smtp", "fonnte"] as const;
export const PAYMENT_PROVIDERS = ["manual-bank-transfer"] as const;

export const channelProviderMeta = {
  "gmail-smtp": {
    label: "Gmail SMTP",
    channel: "email",
    description: "Email lead dan email autentikasi lewat smtp.gmail.com (port 465 TLS atau 587 STARTTLS).",
  },
  fonnte: {
    label: "Fonnte",
    channel: "whatsapp",
    description: "WhatsApp outbound dengan batas 1.000 pesan diterima provider per workspace per bulan Asia/Jakarta.",
  },
} as const;

export const paymentProviderMeta = {
  "manual-bank-transfer": {
    label: "Transfer bank manual",
    description: "Invoice transfer manual dengan verifikasi Owner/Admin. Tanpa URL checkout palsu.",
  },
} as const;

export function isChannelProvider(value: string): value is (typeof CHANNEL_PROVIDERS)[number] {
  return (CHANNEL_PROVIDERS as readonly string[]).includes(value);
}

export function isPaymentProvider(value: string): value is (typeof PAYMENT_PROVIDERS)[number] {
  return (PAYMENT_PROVIDERS as readonly string[]).includes(value);
}

// These schemas register configuration only. Dispatch checks adapter availability separately.
const configurationRegistry = [
  z.strictObject({
    providerKey: z.literal("gmail-smtp"),
    publicConfig: z.strictObject({
      port: z.union([z.literal(465), z.literal(587)]),
      senderName: singleLine(120),
      senderAddress: z.email().max(254),
    }),
    secret: text(64).transform(value => value.replace(/ /g, "")).pipe(z.string().regex(/^[a-zA-Z0-9]{16}$/)).optional(),
  }),
  z.strictObject({
    providerKey: z.literal("fonnte"),
    publicConfig: z.strictObject({}),
    secret: text(512).regex(/^[^\s]+$/).optional(),
    webhookSecret: z.string().trim().min(16).max(128).regex(/^[^\s]+$/).optional(),
  }),
  z.strictObject({
    providerKey: z.literal("manual-bank-transfer"),
    publicConfig: z.strictObject({
      bankName: singleLine(120),
      accountNumber: z.string().trim().regex(/^\d{5,34}$/),
      accountHolder: singleLine(120),
      instructions: text(1000),
      invoicePrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,12}$/),
    }),
  }),
] as const;

export const integrationConfigInput = z.discriminatedUnion("providerKey", configurationRegistry);

export type IntegrationConfigInput = z.infer<typeof integrationConfigInput>;
export type GmailPublicConfig = z.infer<typeof configurationRegistry[0]["shape"]["publicConfig"]>;
export type FonntePublicConfig = z.infer<typeof configurationRegistry[1]["shape"]["publicConfig"]>;
export type ManualTransferPublicConfig = z.infer<typeof configurationRegistry[2]["shape"]["publicConfig"]>;

export function parseChannelPublicConfig(providerKey: "gmail-smtp", value: unknown): GmailPublicConfig;
export function parseChannelPublicConfig(providerKey: "fonnte", value: unknown): FonntePublicConfig;
export function parseChannelPublicConfig(providerKey: string, value: unknown): Record<string, unknown> {
  if (providerKey === "gmail-smtp") {
    return configurationRegistry[0].shape.publicConfig.parse(value);
  }
  if (providerKey === "fonnte") {
    return configurationRegistry[1].shape.publicConfig.parse(value);
  }
  throw new Error("Provider channel tidak terdaftar.");
}

export function parsePaymentPublicConfig(providerKey: "manual-bank-transfer", value: unknown): ManualTransferPublicConfig;
export function parsePaymentPublicConfig(providerKey: string, value: unknown): Record<string, unknown> {
  if (providerKey === "manual-bank-transfer") {
    return configurationRegistry[2].shape.publicConfig.parse(value);
  }
  throw new Error("Provider pembayaran tidak terdaftar.");
}

export const integrationActionInput = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("test"),
    providerKey: z.enum(CHANNEL_PROVIDERS),
    target: z.string().trim().min(3).max(254).optional(),
  }),
  z.strictObject({ action: z.literal("enable"), providerKey: z.enum(CHANNEL_PROVIDERS) }),
  z.strictObject({ action: z.literal("disable"), providerKey: z.enum(CHANNEL_PROVIDERS) }),
]);
