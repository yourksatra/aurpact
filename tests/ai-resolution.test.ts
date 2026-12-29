import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { hasDatabase, prepareTestEnv } from "./helpers/env.ts";

prepareTestEnv();

const { resolveRuntimeConfig } = await import("../src/lib/ai/client.ts");
const { sealIntegrationSecret } = await import("../src/lib/security/secrets.ts");

const originalEnv = {
  LLM_API_KEY: process.env.LLM_API_KEY,
  LLM_BASE_URL: process.env.LLM_BASE_URL,
  LLM_MODEL: process.env.LLM_MODEL,
};

function restoreEnv() {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("AI provider resolution priority", () => {
  it("falls back to deterministic mode (null) when DB and env are absent", async () => {
    delete process.env.LLM_API_KEY;
    assert.equal(await resolveRuntimeConfig(), null);
  });

  it("falls back to .env configuration when no DB workspace config exists", async () => {
    process.env.LLM_API_KEY = "env-key-123456";
    process.env.LLM_BASE_URL = "https://env.example.test/v1/";
    process.env.LLM_MODEL = "env-model";
    try {
      const config = await resolveRuntimeConfig();
      assert.equal(config?.source, "env");
      assert.equal(config?.baseUrl, "https://env.example.test/v1");
      assert.equal(config?.model, "env-model");
      assert.equal(config?.apiKey, "env-key-123456");
    } finally {
      restoreEnv();
    }
  });

  it("keeps SSRF guards on env/provider URL handling", async () => {
    const { validateAiBaseUrl } = await import("../src/lib/ai/config.ts");
    assert.equal(validateAiBaseUrl("https://169.254.169.254/latest", "custom").ok, false);
    assert.equal(validateAiBaseUrl("http://10.0.0.5/v1", "openai").ok, false);
    assert.equal(validateAiBaseUrl("http://127.0.0.1:11434/v1", "ollama").ok, true);
  });
});

describe("AI provider resolution database tests", { skip: !hasDatabase() }, () => {
  let prisma: typeof import("../src/lib/db.ts").prisma;
  let workspaceId = "";

  before(async () => {
    prisma = (await import("../src/lib/db.ts")).prisma;
    const workspace = await prisma.workspace.create({
      data: { name: "AI Test", slug: `test-ai-${randomUUID()}` },
    });
    workspaceId = workspace.id;
  });

  after(async () => {
    await prisma.workspace.deleteMany({ where: { id: workspaceId } });
    restoreEnv();
    await prisma.$disconnect();
  });

  it("prefers enabled DB config and decrypts its API key", async () => {
    process.env.LLM_API_KEY = "env-key-should-not-win";
    const encryptedApiKey = sealIntegrationSecret("AIza-db-secret-key", workspaceId, "ai");
    await prisma.aiConfig.create({
      data: {
        workspaceId,
        provider: "gemini",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
        model: "gemini-2.0-flash",
        encryptedApiKey,
        enabled: true,
        temperature: 0.2,
        timeoutMs: 7000,
      },
    });
    const config = await resolveRuntimeConfig(workspaceId);
    assert.equal(config?.source, "database");
    assert.equal(config?.provider, "gemini");
    assert.equal(config?.apiKey, "AIza-db-secret-key");
    assert.equal(config?.model, "gemini-2.0-flash");
    assert.equal(config?.timeoutMs, 7000);
  });

  it("ignores disabled or unsafe DB config and falls back to env", async () => {
    await prisma.aiConfig.update({
      where: { workspaceId },
      data: { enabled: false },
    });
    const disabled = await resolveRuntimeConfig(workspaceId);
    assert.equal(disabled?.source, "env");
    assert.equal(disabled?.apiKey, "env-key-should-not-win");

    await prisma.aiConfig.update({
      where: { workspaceId },
      data: { enabled: true, baseUrl: "http://169.254.169.254/latest/meta-data" },
    });
    const unsafe = await resolveRuntimeConfig(workspaceId);
    assert.equal(unsafe?.source, "env");

    delete process.env.LLM_API_KEY;
    const none = await resolveRuntimeConfig(workspaceId);
    assert.equal(none, null);
  });
});
