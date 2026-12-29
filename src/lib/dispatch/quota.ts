import type { Prisma } from "@prisma/client";
import { jakartaPeriod, nextJakartaPeriodStart } from "./time.ts";
import { prisma } from "../db.ts";
import { FONNTE_MONTHLY_LIMIT } from "../integrations/fonnte.ts";

export { FONNTE_MONTHLY_LIMIT };

const FONNTE_PROVIDER = "fonnte";

export interface QuotaSnapshot {
  period: string;
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
}

export async function getFonnteQuota(
  db: Prisma.TransactionClient | typeof prisma = prisma,
  workspaceId: string,
  now: Date = new Date()
): Promise<QuotaSnapshot> {
  const period = jakartaPeriod(now);
  const usage = await db.channelUsage.findUnique({
    where: {
      workspaceId_providerKey_period: {
        workspaceId,
        providerKey: FONNTE_PROVIDER,
        period,
      },
    },
    select: { used: true },
  });
  const used = usage?.used ?? 0;
  return {
    period,
    used,
    limit: FONNTE_MONTHLY_LIMIT,
    remaining: Math.max(0, FONNTE_MONTHLY_LIMIT - used),
    resetsAt: nextJakartaPeriodStart(now).toISOString(),
  };
}

export async function reserveFonnteQuota(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  now: Date = new Date()
) {
  const period = jakartaPeriod(now);
  const rows = await tx.$queryRaw<Array<{ used: number }>>`
    INSERT INTO "channel_usages" ("workspaceId", "providerKey", "period", "used", "updatedAt")
    VALUES (${workspaceId}, ${FONNTE_PROVIDER}, ${period}, 1, ${now})
    ON CONFLICT ("workspaceId", "providerKey", "period")
    DO UPDATE SET
      "used" = "channel_usages"."used" + 1,
      "updatedAt" = ${now}
    WHERE "channel_usages"."used" < ${FONNTE_MONTHLY_LIMIT}
    RETURNING "used"
  `;
  if (!rows.length) {
    return { reserved: false as const, period, used: FONNTE_MONTHLY_LIMIT };
  }
  return { reserved: true as const, period, used: Number(rows[0].used) };
}

export async function releaseFonnteReservation(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  period: string,
  now: Date = new Date()
) {
  const result = await tx.channelUsage.updateMany({
    where: {
      workspaceId,
      providerKey: FONNTE_PROVIDER,
      period,
      used: { gt: 0 },
    },
    data: { used: { decrement: 1 }, updatedAt: now },
  });
  return result.count > 0;
}
