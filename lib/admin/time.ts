// Admin dates (redesign P2.5): relative time ("2 hours ago" / "منذ ساعتين") with the full date in
// Cairo time as the tooltip. Western digits in both languages. Pure functions, easy to test.
import type { AdminLocale } from "./copy";

const ZONE = "Africa/Cairo";
const SUFFIX: Record<AdminLocale, string> = { en: "Cairo time", ar: "بتوقيت القاهرة" };

const UNITS: { unit: Intl.RelativeTimeFormatUnit; ms: number }[] = [
  { unit: "year", ms: 365 * 86_400_000 },
  { unit: "month", ms: 30 * 86_400_000 },
  { unit: "week", ms: 7 * 86_400_000 },
  { unit: "day", ms: 86_400_000 },
  { unit: "hour", ms: 3_600_000 },
  { unit: "minute", ms: 60_000 },
];

const tag = (locale: AdminLocale) => (locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB");

/** The date as a Date, or null when the text is not a date. Accepts "2026-12-22 10:00:00" (UTC, no zone) too. */
export function parseAdminDate(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const d = value instanceof Date ? value : new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "2 hours ago", "منذ ساعتين". Under a minute: "now" / "الآن". Dates in the future read "in 3 days". */
export function relativeTime(value: string | Date | null | undefined, locale: AdminLocale, now: number = Date.now()): string {
  const d = parseAdminDate(value);
  if (!d) return "";
  const diff = d.getTime() - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(tag(locale), { numeric: "auto" });
  for (const { unit, ms } of UNITS) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return rtf.format(0, "second");
}

/** Full date for the tooltip, in Cairo time, with the zone named in words. */
export function fullTime(value: string | Date | null | undefined, locale: AdminLocale): string {
  const d = parseAdminDate(value);
  if (!d) return "";
  const text = new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeStyle: "short", timeZone: ZONE }).format(d);
  return `${text} (${SUFFIX[locale]})`;
}
