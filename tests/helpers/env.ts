import { randomBytes } from "node:crypto";

export function prepareTestEnv() {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (path?: string) => void }).loadEnvFile;
  for (const file of [".env.local", ".env"]) {
    try {
      loadEnvFile?.(file);
    } catch {
      // Optional local env file.
    }
  }
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  if (!process.env.INTEGRATION_ENCRYPTION_KEY || !/^[a-fA-F0-9]{64}$/.test(process.env.INTEGRATION_ENCRYPTION_KEY)) {
    process.env.INTEGRATION_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  }
  delete process.env.LLM_API_KEY;
  delete process.env.FONNTE_API_URL;
}

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}
