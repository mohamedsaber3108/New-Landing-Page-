"use client";

import type { AdminLocale } from "@/lib/admin/copy";
import { fullTime, parseAdminDate, relativeTime } from "@/lib/admin/time";

/** A date as relative text. The full date (Cairo time) is the tooltip and the title attribute. */
export function AdminTime({ iso, locale }: { iso: string; locale: AdminLocale }) {
  const d = parseAdminDate(iso);
  if (!d) return <bdi dir="ltr">{iso}</bdi>;
  const full = fullTime(d, locale);
  return <time dateTime={d.toISOString()} title={full}>{relativeTime(d, locale)}</time>;
}
