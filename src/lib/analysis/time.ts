/**
 * Local-time helpers. Instagram exports store UTC epoch seconds, so every
 * "hour of day" or "day" metric depends on a timezone the user can see and
 * change (PRD §6.4).
 */

export interface LocalParts {
  year: number;
  month: number; // 0-11
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
  dayKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function listTimeZones(): string[] {
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] };
    const zones = intl.supportedValuesOf?.("timeZone");
    if (zones?.length) return zones.includes("UTC") ? zones : ["UTC", ...zones];
  } catch {
    /* fall through */
  }
  return ["UTC"];
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Returns a fast converter from UTC ms to local calendar parts. Offsets are
 * cached per UTC hour, which is exact for every zone whose transitions fall on
 * hour boundaries (virtually all of them).
 */
export function makeLocalizer(timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  const cache = new Map<number, number>();

  const offsetFor = (ms: number) => {
    const bucket = Math.floor(ms / 3_600_000);
    let off = cache.get(bucket);
    if (off === undefined) {
      const at = bucket * 3_600_000;
      const parts = fmt.formatToParts(new Date(at));
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
      off = asUtc - at;
      cache.set(bucket, off);
    }
    return off;
  };

  return (ms: number): LocalParts => {
    const d = new Date(ms + offsetFor(ms));
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const day = d.getUTCDate();
    return {
      year,
      month,
      day,
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      weekday: d.getUTCDay(),
      dayKey: `${year}-${pad(month + 1)}-${pad(day)}`,
      monthKey: `${year}-${pad(month + 1)}`,
    };
  };
}

export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(key: string, n: number): string {
  const d = dayKeyToDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((dayKeyToDate(b).getTime() - dayKeyToDate(a).getTime()) / 86_400_000);
}

export function formatDayKey(key: string, opts: { year?: boolean } = {}): string {
  const d = dayKeyToDate(key);
  return `${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCDate()}${opts.year ? `, ${d.getUTCFullYear()}` : ""}`;
}

export function formatHour(h: number): string {
  if (h === 0) return "12 AM";
  if (h === 12) return "12 PM";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

export function formatClock(p: LocalParts): string {
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${h12}:${pad(p.minute)} ${p.hour < 12 ? "AM" : "PM"}`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}
