import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redact, redactText, sanitizeError } from "../src/lib/logging/logger.ts";

describe("Structured logger redaction", () => {
  it("redacts sensitive keys and bearer tokens", () => {
    const output = redact({
      providerKey: "fonnte",
      token: "super-secret-token",
      nested: { password: "p@ss", apiKey: "sk-123456", safe: "ok" },
      header: "Bearer abc.def.ghi",
      url: "https://example.test/hook?token=secret123&x=1",
    }) as Record<string, unknown>;
    assert.equal(output.providerKey, "fonnte");
    assert.equal(output.token, "[REDACTED]");
    assert.deepEqual(output.nested, { password: "[REDACTED]", apiKey: "[REDACTED]", safe: "ok" });
    assert.equal(output.header, "Bearer [REDACTED]");
    assert.equal(output.url, "https://example.test/hook?token=[REDACTED]&x=1");
  });

  it("sanitizes errors and removes explicitly supplied secrets", () => {
    const error = new Error("Auth failed for password=abcd1234 token my-secret-value");
    const message = sanitizeError(error, ["my-secret-value"]);
    assert.equal(message.includes("my-secret-value"), false);
    assert.equal(message.includes("\n"), false);
    assert.match(redactText("Authorization: Bearer xyz"), /REDACTED/);
  });
});
