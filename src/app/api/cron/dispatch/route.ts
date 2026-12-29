import { timingSafeEqual, createHash } from "node:crypto";
import { processDueJobs } from "@/lib/dispatch/worker";
import { logger, sanitizeError } from "@/lib/logging/logger";

export const dynamic = "force-dynamic";

function secretMatches(provided: string, expected: string) {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (secret.length < 16) {
    return Response.json(
      { error: "CRON_SECRET belum dikonfigurasi (minimal 16 karakter)." },
      { status: 503 }
    );
  }
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const provided = bearer || request.headers.get("x-cron-secret") || "";
  if (!secretMatches(provided, secret)) {
    return Response.json({ error: "Autentikasi cron tidak valid." }, { status: 401 });
  }
  const url = new URL(request.url);
  const limitRaw = Number(url.searchParams.get("limit") ?? "25");
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, Math.floor(limitRaw))) : 25;

  try {
    const result = await processDueJobs({ limit });
    return Response.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("cron.dispatch_failed", { error: sanitizeError(error) });
    return Response.json({ error: "Dispatch gagal dijalankan." }, { status: 500 });
  }
}
