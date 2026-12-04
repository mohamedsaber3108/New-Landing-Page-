// Shared admin data states (LM-ADM-10a, LM-SHR-05): loading, empty, error,
// forbidden (no permission) and stale. Every state is text, never colour only.
// loading, empty, forbidden and stale use role="status"; error uses
// role="alert" and shows Retry when onRetry is given. Stale shows the last
// update time in the page language. Uses existing admin classes only.
// shortcut: `locale` is only needed for kind="stale"; it defaults to English.
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";

export type AdminStateKind = "loading" | "empty" | "error" | "forbidden" | "stale";

/** Local time (not UTC) in the page language; "" when the value is not a date. */
export function stateTime(value: Date | string | number, locale: AdminLocale): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(d);
}

export function AdminState({ kind, t, locale = "en", message, onRetry, updatedAt }: {
  kind: AdminStateKind;
  t: AdminCopy;
  locale?: AdminLocale;
  message?: string;
  onRetry?: () => void;
  updatedAt?: Date | string | number;
}) {
  const S = t.states;
  const when = kind === "stale" && updatedAt !== undefined ? new Date(updatedAt) : null;
  const shown = when && !Number.isNaN(when.getTime()) ? stateTime(when, locale) : "";
  const bad = kind === "error" || kind === "forbidden";
  return (
    <div className={`admin-state admin-state-${kind}`} data-state={kind} role={kind === "error" ? "alert" : "status"}>
      <p className={bad ? "admin-error" : "admin-status"}>{message ?? S[kind]}</p>
      {when && shown && (
        <p className="admin-hint">{S.lastUpdated}: <time dateTime={when.toISOString()}>{shown}</time></p>
      )}
      {onRetry && (kind === "error" || kind === "stale") && (
        <p><button type="button" className="admin-button secondary" onClick={onRetry}>{S.retry}</button></p>
      )}
    </div>
  );
}
