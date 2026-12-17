// Shared admin data states (LM-ADM-10a, LM-SHR-05): loading, empty, error,
// forbidden (no permission) and stale. Every state is text, never colour only.
// loading, empty, forbidden and stale use role="status"; error uses
// role="alert" and shows Retry when onRetry is given. Stale shows the last
// update time in the page language. Uses existing admin classes only.
// AdminZone is the persistent wrapper for a tab: one role="status" that stays
// mounted, with a focusable zone around it so focus survives Retry. An error
// (role="alert") sits beside it, never inside. ListStatus picks the state.
import { createContext, useCallback, useContext, useRef, type ReactNode } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";

export type AdminStateKind = "loading" | "empty" | "error" | "forbidden" | "stale";

/** Local time (not UTC) in the page language; "" when the value is not a date. */
export function stateTime(value: Date | string | number, locale: AdminLocale): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(d);
}

const InLive = createContext(false);
const ZoneFocus = createContext<(() => void) | null>(null);

type Common = { t: AdminCopy; message?: string; onRetry?: () => void };
// locale is required for "stale" (the time is shown in the page language).
export type AdminStateProps =
  | (Common & { kind: "stale"; locale: AdminLocale; updatedAt?: Date | string | number })
  | (Common & { kind: Exclude<AdminStateKind, "stale">; locale?: AdminLocale; updatedAt?: undefined });

export function AdminState({ kind, t, locale = "en", message, onRetry, updatedAt }: AdminStateProps) {
  const inLive = useContext(InLive);
  const focusZone = useContext(ZoneFocus);
  const S = t.states;
  const when = kind === "stale" && updatedAt !== undefined ? new Date(updatedAt) : null;
  const shown = when && !Number.isNaN(when.getTime()) ? stateTime(when, locale) : "";
  const bad = kind === "error" || kind === "forbidden";
  return (
    <div className={`admin-state admin-state-${kind}`} data-state={kind} role={kind === "error" ? "alert" : inLive ? undefined : "status"}>
      <p className={bad ? "admin-error" : "admin-status"}>{message ?? S[kind]}</p>
      {when && shown && (
        <p className="admin-hint">{S.lastUpdated}: <time dateTime={when.toISOString()}>{shown}</time></p>
      )}
      {onRetry && (kind === "error" || kind === "stale") && (
        <p><button type="button" className="admin-button secondary" onClick={() => { focusZone?.(); onRetry?.(); }}>{S.retry}</button></p>
      )}
    </div>
  );
}

/** One persistent role="status" with changing content; `children` (an error) sit outside it. */
export function AdminZone({ live, children }: { live: ReactNode; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const focus = useCallback(() => { ref.current?.focus(); }, []);
  return (
    <div ref={ref} tabIndex={-1} className="admin-state-zone">
      <ZoneFocus.Provider value={focus}>
        <InLive.Provider value={true}><div role="status">{live}</div></InLive.Provider>
        {children}
      </ZoneFocus.Provider>
    </div>
  );
}

type ListStatusProps = {
  t: AdminCopy; locale: AdminLocale; busy: boolean; failed: boolean; rows: number;
  loading: string; failedText: string; empty: string; count: string; onRetry: () => void;
  /** Only for a tab that keeps its old rows after a failed refresh. */
  updatedAt?: Date | string | number;
  /** A tab's own result line (Staff). Said by the same live region, under the state. */
  note?: string;
  /** The server answered 403: say the role has no permission, not that loading failed (PR 35 low). */
  forbidden?: boolean;
};

/** Loading, count, empty, stale or error for a list tab. Props in, markup out. */
export function ListStatus({ t, locale, busy, failed, rows, loading, failedText, empty, count, onRetry, updatedAt, note, forbidden }: ListStatusProps) {
  const stale = !busy && failed && rows > 0 && updatedAt !== undefined;
  // Stale uses the shared stale copy: it says the rows on screen may be old.
  const live = busy ? <AdminState kind="loading" t={t} locale={locale} message={loading} />
    : stale ? <AdminState kind="stale" t={t} locale={locale} onRetry={onRetry} updatedAt={updatedAt} />
    : failed ? null
    : rows === 0 ? <AdminState kind="empty" t={t} locale={locale} message={empty} />
    : <p className="admin-status">{count}</p>;
  return (
    <AdminZone live={<>{live}{note ? <p className="admin-status">{note}</p> : null}</>}>
      {!busy && failed && !stale && (forbidden
        ? <AdminState kind="forbidden" t={t} locale={locale} />
        : <AdminState kind="error" t={t} locale={locale} message={failedText} onRetry={onRetry} />)}
    </AdminZone>
  );
}
