import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { integrationConfigInput } from "../src/lib/integrations/config.ts";
import { integrationKey, openIntegrationSecret, sealIntegrationSecret } from "../src/lib/security/secrets.ts";

process.env.INTEGRATION_ENCRYPTION_KEY = randomBytes(32).toString("hex");

describe("Workspace integration settings", () => {
  it("round-trips secrets with unique ciphertext and binds them to the workspace and provider", () => {
    const secret = "mock-provider-secret";
    const first = sealIntegrationSecret(secret, "workspace-a", "fonnte");
    const second = sealIntegrationSecret(secret, "workspace-a", "fonnte");

    assert.notEqual(first, second);
    assert.equal(first.includes(secret), false);
    assert.equal(openIntegrationSecret(first, "workspace-a", "fonnte"), secret);
    assert.throws(() => openIntegrationSecret(first, "workspace-b", "fonnte"));
    assert.throws(() => openIntegrationSecret(first, "workspace-a", "gmail-smtp"));
  });

  it("rejects invalid encryption keys without reporting the input", () => {
    assert.throws(() => integrationKey("fake-sensitive-key"), error => {
      return error instanceof Error && !error.message.includes("fake-sensitive-key");
    });
  });

  it("normalizes Gmail App Password formatting and restricts its transport settings", () => {
    const input = {
      providerKey: "gmail-smtp",
      publicConfig: { port: 587, senderName: "Aurenco", senderAddress: "app@example.com" },
      secret: "abcd efgh ijkl mnop",
    };
    const parsed = integrationConfigInput.parse(input);
    assert.equal(parsed.providerKey, "gmail-smtp");
    assert.equal(parsed.secret, "abcdefghijklmnop");
    assert.equal(integrationConfigInput.safeParse({ ...input, publicConfig: { ...input.publicConfig, port: 25 } }).success, false);
    assert.equal(integrationConfigInput.safeParse({ ...input, enabled: true }).success, false);
  });

  it("rejects unknown providers and credential fields in public configuration", () => {
    assert.equal(integrationConfigInput.safeParse({ providerKey: "unknown", publicConfig: {} }).success, false);
    assert.equal(integrationConfigInput.safeParse({
      providerKey: "fonnte",
      publicConfig: { token: "fake-provider-token" },
      secret: "valid-placeholder-token",
    }).success, false);
  });
});
