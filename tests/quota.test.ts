import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { hasDatabase, prepareTestEnv } from "./helpers/env.ts";

prepareTestEnv();

const {
  isQuietHours,
  jakartaPeriod,
  nextJakartaPeriodStart,
  nextQuietHoursEnd,
  normalizeJakartaPhone,
  jakartaHour,
} = await import("../src/lib/dispatch/time.ts");
const {
  getFonnteQuota,
  releaseFonnteReservation,
  reserveFonnteQuota,
} = await import("../src/lib/dispatch/quota.ts");

describe("Jakarta time helpers", () => {
  it("computes monthly period and reset boundary in Asia/Jakarta", () => {
    const beforeMidnight = new Date("2026-08-31T16:59:59.000Z"); // 23:59:59 WIB
    const afterMidnight = new Date("2026-08-31T17:00:00.000Z"); // 00:00:00 WIB Sep 1
    assert.equal(jakartaPeriod(beforeMidnight), "2026-08");
    assert.equal(jakartaPeriod(afterMidnight), "2026-09");
    assert.equal(
      nextJakartaPeriodStart(beforeMidnight).toISOString(),
      "2026-08-31T17:00:00.000Z"
    );
    assert.equal(jakartaHour(beforeMidnight), 23);
    assert.equal(jakartaHour(afterMidnight), 0);
  });

  it("handles quiet hours windows including cross-midnight", () => {
    const late = new Date("2026-08-31T15:00:00.000Z"); // 22:00 WIB
    const morning = new Date("2026-09-01T00:59:00.000Z"); // 07:59 WIB
    const open = new Date("2026-09-01T01:00:00.000Z"); // 08:00 WIB
    assert.equal(isQuietHours(late, 21, 8), true);
    assert.equal(isQuietHours(morning, 21, 8), true);
    assert.equal(isQuietHours(open, 21, 8), false);
    assert.equal(nextQuietHoursEnd(late, 8).toISOString(), "2026-09-01T01:00:00.000Z");
    assert.equal(isQuietHours(open, 8, 8), false);
    assert.equal(isQuietHours(new Date("2026-09-01T05:00:00.000Z"), 12, 14), true); // 12:00 WIB
  });

  it("normalizes Indonesian phone numbers", () => {
    assert.equal(normalizeJakartaPhone("0812-3456-7890"), "6281234567890");
    assert.equal(normalizeJakartaPhone("+62 812 3456 7890"), "6281234567890");
    assert.equal(normalizeJakartaPhone("81234567890"), "6281234567890");
  });
});

describe("Fonnte monthly quota", { skip: !hasDatabase() }, () => {
  let prisma: typeof import("../src/lib/db.ts").prisma;
  let workspaceId = "";

  before(async () => {
    prisma = (await import("../src/lib/db.ts")).prisma;
    const workspace = await prisma.workspace.create({
      data: { name: "Quota Test", slug: `test-quota-${randomUUID()}` },
    });
    workspaceId = workspace.id;
  });

  after(async () => {
    await prisma.workspace.deleteMany({ where: { id: workspaceId } });
    await prisma.$disconnect();
  });

  it("reports period usage and enforces cap with concurrent reservations", async () => {
    const now = new Date("2026-08-31T15:00:00.000Z"); // 2026-08 WIB
    const initial = await getFonnteQuota(prisma, workspaceId, now);
    assert.equal(initial.period, "2026-08");
    assert.equal(initial.used, 0);
    assert.equal(initial.remaining, 1000);

    await prisma.channelUsage.create({
      data: { workspaceId, providerKey: "fonnte", period: "2026-08", used: 995 },
    });
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        prisma.$transaction((tx) => reserveFonnteQuota(tx, workspaceId, now))
      )
    );
    const reserved = results.filter((item) => item.reserved);
    const rejected = results.filter((item) => !item.reserved);
    assert.equal(reserved.length, 5);
    assert.equal(rejected.length, 5);
    assert.deepEqual(
      reserved.map((item) => item.used).sort((a, b) => a - b),
      [996, 997, 998, 999, 1000]
    );

    const full = await prisma.$transaction((tx) => reserveFonnteQuota(tx, workspaceId, now));
    assert.equal(full.reserved, false);
    assert.equal((await getFonnteQuota(prisma, workspaceId, now)).remaining, 0);

    await prisma.$transaction((tx) => releaseFonnteReservation(tx, workspaceId, "2026-08", now));
    assert.equal((await getFonnteQuota(prisma, workspaceId, now)).used, 999);

    // New Jakarta month starts with a fresh quota.
    const nextMonth = new Date("2026-08-31T17:00:01.000Z");
    const fresh = await getFonnteQuota(prisma, workspaceId, nextMonth);
    assert.equal(fresh.period, "2026-09");
    assert.equal(fresh.used, 0);
    assert.equal(fresh.remaining, 1000);
    const nextReservation = await prisma.$transaction((tx) =>
      reserveFonnteQuota(tx, workspaceId, nextMonth)
    );
    assert.equal(nextReservation.reserved, true);
    assert.equal(nextReservation.used, 1);
  });
});
