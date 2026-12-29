import { prisma } from "@/lib/db";
import { logger, sanitizeError } from "@/lib/logging/logger";

export const dynamic = "force-dynamic";

const ENCRYPTION_KEY = /^[a-fA-F0-9]{64}$/;
const STALE_QUEUE_MS = Math.max(1, Number(process.env.HEALTH_STALE_QUEUE_MINUTES || 15)) * 60 * 1000;

function checkConfig() {
  const authSecret = process.env.AUTH_SECRET ?? "";
  const encryptionKey = process.env.INTEGRATION_ENCRYPTION_KEY ?? "";
  const authOk = authSecret.length >= 32 && !authSecret.startsWith("replace-with-");
  const encryptionOk = ENCRYPTION_KEY.test(encryptionKey);
  return {
    ok: authOk && encryptionOk,
    authSecret: authOk ? "ok" : "invalid_or_missing",
    integrationEncryptionKey: encryptionOk ? "ok" : "invalid_or_missing",
  };
}

export async function GET() {
  const startedAt = Date.now();
  const config = checkConfig();
  const now = new Date();
  let dbOk = false;
  let migrations = { ok: false, applied: 0, failed: 0 };
  let queue = {
    ok: false,
    queued: 0,
    paused: 0,
    processing: 0,
    failed: 0,
    staleQueued: 0,
    expiredLeases: 0,
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch (error) {
    logger.error("health.db_failed", { error: sanitizeError(error) });
  }

  if (dbOk) {
    try {
      const rows = await prisma.$queryRaw<
        Array<{ applied: number; failed: number }>
      >`SELECT
          COUNT(*) FILTER (WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL)::int AS applied,
          COUNT(*) FILTER (WHERE "finished_at" IS NULL AND "rolled_back_at" IS NULL)::int AS failed
        FROM "_prisma_migrations"`;
      const applied = Number(rows[0]?.applied ?? 0);
      const failed = Number(rows[0]?.failed ?? 0);
      migrations = { ok: failed === 0 && applied > 0, applied, failed };
    } catch (error) {
      logger.error("health.migrations_failed", { error: sanitizeError(error) });
    }

    try {
      const [queued, paused, processing, failed, staleQueued, expiredLeases] = await Promise.all([
        prisma.outboundJob.count({ where: { status: "queued" } }),
        prisma.outboundJob.count({ where: { status: { in: ["paused_quiet_hours", "paused_quota"] } } }),
        prisma.outboundJob.count({ where: { status: "processing" } }),
        prisma.outboundJob.count({ where: { status: "failed" } }),
        prisma.outboundJob.count({
          where: {
            status: "queued",
            nextAttemptAt: { lte: new Date(now.getTime() - STALE_QUEUE_MS) },
          },
        }),
        prisma.outboundJob.count({
          where: { status: "processing", leaseUntil: { lt: new Date(now.getTime() - 2 * 60 * 1000) } },
        }),
      ]);
      queue = {
        ok: staleQueued === 0 && expiredLeases === 0,
        queued,
        paused,
        processing,
        failed,
        staleQueued,
        expiredLeases,
      };
    } catch (error) {
      logger.error("health.queue_failed", { error: sanitizeError(error) });
    }
  }

  const ok = dbOk && config.ok && migrations.ok && queue.ok;
  const body = {
    ok,
    app: "Aurpact — Pacta by Auren",
    timestamp: new Date().toISOString(),
    latencyMs: Date.now() - startedAt,
    checks: {
      db: dbOk ? "ok" : "down",
      config,
      migrations,
      queue,
    },
  };
  return Response.json(body, {
    status: ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
