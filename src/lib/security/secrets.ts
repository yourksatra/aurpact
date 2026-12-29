import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const algorithm = "aes-256-gcm";
const tagLength = 16;

export function integrationKey(encoded = process.env.INTEGRATION_ENCRYPTION_KEY) {
  if (!encoded || !/^[a-fA-F0-9]{64}$/.test(encoded)) {
    throw new Error("INTEGRATION_ENCRYPTION_KEY harus berisi 64 karakter heksadesimal.");
  }
  return Buffer.from(encoded, "hex");
}

export function sealIntegrationSecret(secret: string, workspaceId: string, providerKey: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(algorithm, integrationKey(), iv, { authTagLength: tagLength });
  cipher.setAAD(Buffer.from(JSON.stringify(["v1", workspaceId, providerKey])));
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function openIntegrationSecret(envelope: string, workspaceId: string, providerKey: string) {
  const parts = envelope.split(".");
  if (parts.length !== 4 || parts[0] !== "v1" || parts.slice(1).some(part => !/^[\w-]+$/.test(part))) {
    throw new Error("Format secret integrasi tidak valid.");
  }
  const [iv, tag, encrypted] = parts.slice(1).map(part => Buffer.from(part, "base64url"));
  if (iv.length !== 12 || tag.length !== tagLength) throw new Error("Format secret integrasi tidak valid.");
  const decipher = createDecipheriv(algorithm, integrationKey(), iv, { authTagLength: tagLength });
  decipher.setAAD(Buffer.from(JSON.stringify(["v1", workspaceId, providerKey])));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
