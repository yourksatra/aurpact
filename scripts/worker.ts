import { prisma } from "../src/lib/db.ts";
import { processDueJobs } from "../src/lib/dispatch/worker.ts";
import { logger, sanitizeError } from "../src/lib/logging/logger.ts";

const loadEnvFile = (process as unknown as { loadEnvFile?: (path?: string) => void }).loadEnvFile;
try {
  loadEnvFile?.(".env");
} catch {
  // Production injects environment variables directly.
}

const pollMs = Math.max(1000, Number(process.env.WORKER_POLL_MS || 5000));
const batchSize = Math.max(1, Math.min(100, Number(process.env.WORKER_BATCH_SIZE || 25)));
let running = true;
let timer: NodeJS.Timeout | null = null;

function stop(signal: string) {
  logger.info("worker.stopping", { signal });
  running = false;
  if (timer) clearTimeout(timer);
}

process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));

async function tick() {
  try {
    const result = await processDueJobs({ limit: batchSize });
    if (result.results.length) {
      logger.info("worker.batch", {
        processed: result.processed,
        outcomes: result.results.map((item) => item.outcome),
      });
    }
  } catch (error) {
    logger.error("worker.tick_failed", { error: sanitizeError(error) });
  }
  if (running) timer = setTimeout(tick, pollMs);
}

async function main() {
  logger.info("worker.started", { pollMs, batchSize });
  await tick();
  await new Promise<void>((resolve) => {
    process.once("SIGTERM", () => resolve());
    process.once("SIGINT", () => resolve());
  });
  running = false;
  if (timer) clearTimeout(timer);
  await prisma.$disconnect();
  logger.info("worker.stopped", {});
  process.exit(0);
}

void main();
