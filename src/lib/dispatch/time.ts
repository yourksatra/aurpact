export const JAKARTA_TZ = "Asia/Jakarta";
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

const partsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: JAKARTA_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function jakartaParts(date: Date) {
  const values: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour % 24,
    minute: values.minute,
    second: values.second,
  };
}

export function jakartaPeriod(date: Date = new Date()) {
  const parts = jakartaParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}`;
}

export function jakartaHour(date: Date) {
  return jakartaParts(date).hour;
}

export function isQuietHours(date: Date, startHour: number, endHour: number) {
  if (!Number.isInteger(startHour) || !Number.isInteger(endHour)) return false;
  const start = ((startHour % 24) + 24) % 24;
  const end = ((endHour % 24) + 24) % 24;
  if (start === end) return false;
  const hour = jakartaHour(date);
  if (start > end) return hour >= start || hour < end;
  return hour >= start && hour < end;
}

function jakartaWallClockToUtc(year: number, month: number, day: number, hour = 0, minute = 0, second = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second) - JAKARTA_OFFSET_MS);
}

export function nextQuietHoursEnd(date: Date, endHour: number) {
  const end = ((endHour % 24) + 24) % 24;
  const parts = jakartaParts(date);
  let candidate = jakartaWallClockToUtc(parts.year, parts.month, parts.day, end, 0, 0);
  if (candidate.getTime() <= date.getTime()) {
    const nextDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
    candidate = jakartaWallClockToUtc(
      nextDay.getUTCFullYear(),
      nextDay.getUTCMonth() + 1,
      nextDay.getUTCDate(),
      end,
      0,
      0
    );
  }
  return candidate;
}

export function nextJakartaPeriodStart(date: Date) {
  const parts = jakartaParts(date);
  const nextMonth = new Date(Date.UTC(parts.year, parts.month, 1));
  return jakartaWallClockToUtc(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 1, 0, 0, 0);
}

export function retryDelayMs(attempts: number) {
  const safeAttempts = Math.max(1, Math.floor(attempts));
  return Math.min(60_000 * 2 ** (safeAttempts - 1), 30 * 60_000);
}

export function normalizeJakartaPhone(input: string) {
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("8")) return "62" + digits;
  return digits;
}
