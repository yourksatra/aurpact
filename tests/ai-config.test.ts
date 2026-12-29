import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aiConfigInputSchema, maskAiKey, validateAiBaseUrl } from "../src/lib/ai/config.ts";

describe("AI Provider Config & SSRF Guards", () => {
  it("allows https cloud provider URLs", () => {
    const res = validateAiBaseUrl("https://api.groq.com/openai/v1/", "groq");
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.url, "https://api.groq.com/openai/v1");
  });

  it("blocks cloud metadata hosts and plain http for cloud providers", () => {
    assert.equal(validateAiBaseUrl("http://169.254.169.254/latest/meta-data", "custom").ok, false);
    assert.equal(validateAiBaseUrl("https://metadata.google.internal/v1", "custom").ok, false);
    assert.equal(validateAiBaseUrl("http://api.openai.com/v1", "openai").ok, false);
    assert.equal(validateAiBaseUrl("http://127.0.0.1:11434/v1", "openai").ok, false);
  });

  it("allows localhost http only for ollama provider", () => {
    const res = validateAiBaseUrl("http://127.0.0.1:11434/v1", "ollama");
    assert.equal(res.ok, true);
  });

  it("validates aiConfigInputSchema bounds", () => {
    const ok = aiConfigInputSchema.safeParse({
      provider: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-2.0-flash",
      apiKey: "AIzaSyTest1234567890",
      enabled: true,
      temperature: 0.2,
      timeoutMs: 10000,
    });
    assert.equal(ok.success, true);

    const badTemp = aiConfigInputSchema.safeParse({
      provider: "openai",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      temperature: 3,
    });
    assert.equal(badTemp.success, false);
  });

  it("masks API keys safely", () => {
    assert.equal(maskAiKey("sk-proj-1234567890abcdef"), "sk-••••cdef");
    assert.equal(maskAiKey("12345"), "••••••");
    assert.equal(maskAiKey(null), null);
  });
});
