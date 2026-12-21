"use client";

// Admin audit log viewer (O19-L13, order 019 s.11). Reads GET
// /api/v1/admin/audit (permission audit:view; the read itself is audited).
// Rows are shown as stored: actors are ids and roles, values are scrubbed
// of e-mails and phones on write (lib/api/audit.ts). The list belongs to the
// applied filter: Show older and Try again reuse it (as on the Leads screen).
// A lost race on a write leaves two rows, success then failed: the failed row
// carries the same request id and is shown as Failed (PR #34 low L3).
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { parseUtc } from "./admin-leads";
import { ListStatus } from "./admin-state";
import { AdminButton } from "./ui/admin-button";
import { AdminSelect } from "./ui/admin-select";

export type AuditRow = {
  id: number; ts: string; actorType: string; actorId: number | null; role: string | null; action: string;
  targetType: string | null; targetId: string | null; beforeJson: string | null; afterJson: string | null;
  result: string; requestId: string | null;
};
type Req = { result: string; from: string; to: string; cursor: string | null };
type Res = { kind: "ok"; rows: AuditRow[]; next: string | null } | { kind: "failed" } | { kind: "forbidden" } | { kind: "ended" };

async function load(req: Req): Promise<Res> {
  const q = new URLSearchParams({ limit: "25" });
  if (req.result) q.set("result", req.result);
  if (req.from) q.set("from", req.from);
  if (req.to) q.set("to", req.to);
  if (req.cursor) q.set("cursor", req.cursor);
  try {
    const res = await fetch(`/api/v1/admin/audit?${q.toString()}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 403) return { kind: "forbidden" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { entries?: AuditRow[] }; meta?: { nextCursor?: string } };
    if (!Array.isArray(json.data?.entries)) return { kind: "failed" };
    return { kind: "ok", rows: json.data.entries, next: json.meta?.nextCursor ?? null };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * A write that loses a race leaves a success row (the permission check, and often
 * the first write) and a failed row with the same request id. Show that try once,
 * as the failed row it ended as (PR #34 low L3). Successes of other requests and
 * of a request with no failure stay as they are; paging only groups within the
 * rows on screen.
 */
export function auditRowsForDisplay(rows: AuditRow[]): AuditRow[] {
  const failed = new Set(rows.filter((r) => r.result === "failed" && r.requestId).map((r) => r.requestId));
  return failed.size === 0 ? rows : rows.filter((r) => r.result === "failed" || !r.requestId || !failed.has(r.requestId));
}

/** One short line for a before/after pair, e.g. "status: received -> triaged". */
export function changeText(beforeJson: string | null, afterJson: string | null): string {
  const parse = (v: string | null): Record<string, unknown> | null => {
    if (!v) return null;
    try { const o = JSON.parse(v); return o && typeof o === "object" ? (o as Record<string, unknown>) : null; } catch { return null; }
  };
  const b = parse(beforeJson) ?? {};
  const a = parse(afterJson) ?? {};
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  return keys
    .map((k) => (k in b && k in a ? `${k}: ${String(b[k])} -> ${String(a[k])}` : k in a ? `${k}: ${String(a[k])}` : `${k}: ${String(b[k])} -> (none)`))
    .join("; ");
}

function utc(value: string, locale: AdminLocale): string {
  const d = parseUtc(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
  }).format(d) + " UTC";
}

export function AdminAudit({ t, locale, onSessionEnd }: { t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void }) {
  const A = t.audit;
  const ids = useId();
  const [result, setResult] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  // The filters of the list on screen, as state (not read from a ref in render).
  const [appliedKey, setAppliedKey] = useState("||");
  const [dateError, setDateError] = useState(false);
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  const applied = useRef<Req>({ result: "", from: "", to: "", cursor: null });
  const lastFailed = useRef<Req | null>(null);

  // PR 35 low: a late answer after the screen is gone does nothing (no state change, no late session end).
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const apply = useCallback((r: Res, append: boolean) => {
    if (!alive.current) return;
    setBusy(false);
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "forbidden") { setForbidden(true); setFailed(true); return; }
    if (r.kind === "failed") { setForbidden(false); setFailed(true); return; }
    setForbidden(false);
    setFailed(false);
    setRows((old) => (append ? [...old, ...r.rows] : r.rows));
    setNext(r.next);
  }, []);

  const run = useCallback((req: Req) => {
    setBusy(true);
    void load(req).then((r) => {
      lastFailed.current = r.kind === "failed" ? req : null;
      apply(r, req.cursor !== null);
    });
  }, [apply]);

  useEffect(() => {
    let live = true;
    void load(applied.current).then((r) => { if (live) apply(r, false); });
    return () => { live = false; };
  }, [apply]);

  const show = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (from && to && from > to) { setDateError(true); return; }
    setDateError(false);
    setRows([]);
    setNext(null);
    applied.current = { result, from, to, cursor: null };
    setAppliedKey(`${result}|${from}|${to}`);
    run(applied.current);
  };
  const retry = () => { if (!busy) run(lastFailed.current ?? { ...applied.current, cursor: null }); };
  const more = () => { if (!busy && next) run({ ...applied.current, cursor: next }); };

  const actionLabel = (a: string) => A.actions[a] ?? (t.permissions as Record<string, string>)[a] ?? a;
  const resultLabel = (r: string) => A.results[r as keyof typeof A.results] ?? r;
  const who = (row: AuditRow) => {
    const kind = A.actors[row.actorType as keyof typeof A.actors] ?? row.actorType;
    const role = row.role ? ` · ${t.roles[row.role as keyof typeof t.roles] ?? row.role}` : "";
    return row.actorId != null ? `${kind} #${row.actorId}${role}` : `${kind}${role}`;
  };

  const shown = auditRowsForDisplay(rows);
  const pending = `${result}|${from}|${to}` !== appliedKey;
  return (
    <section className="admin-audit" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{A.heading}</h2>
      <p>{A.intro}</p>
      <form className="admin-filters" onSubmit={show} noValidate>
        <AdminSelect id={`${ids}-r`} label={A.result} value={result} onChange={(e) => setResult(e.target.value)}>
          <option value="">{A.all}</option>
          {(Object.keys(A.results) as (keyof typeof A.results)[]).map((r) => <option key={r} value={r}>{A.results[r]}</option>)}
        </AdminSelect>
        <label htmlFor={`${ids}-f`}>{A.from}</label>
        <input id={`${ids}-f`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-invalid={dateError || undefined} aria-describedby={dateError ? `${ids}-de` : undefined} />
        <label htmlFor={`${ids}-t`}>{A.to}</label>
        <input id={`${ids}-t`} type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={dateError || undefined} aria-describedby={dateError ? `${ids}-de` : undefined} />
        <AdminButton type="submit" variant="secondary" aria-disabled={busy}>{A.apply}</AdminButton>
        {dateError && <p id={`${ids}-de`} className="admin-field-error" role="alert">{A.badDates}</p>}
      </form>
      <ListStatus t={t} locale={locale} busy={busy} failed={failed} rows={shown.length} loading={A.loading} failedText={A.failed} empty={A.empty} count={A.count(shown.length)} onRetry={retry} forbidden={forbidden} note={pending ? t.states.filtersPending : undefined} />
      {shown.length > 0 && (
        <ul className="admin-audit-list" role="list">
          {shown.map((row) => {
            const change = changeText(row.beforeJson, row.afterJson);
            return (
              <li key={row.id} className={"admin-audit-row result-" + row.result} data-action={row.action}>
                <div className="admin-lead-head">
                  <h3>{actionLabel(row.action)}</h3>
                  <span className="admin-tag">{resultLabel(row.result)}</span>
                </div>
                <dl className="admin-lead-facts">
                  <dt>{A.when}</dt>
                  <dd><time dateTime={row.ts}>{utc(row.ts, locale)}</time></dd>
                  <dt>{A.who}</dt>
                  <dd>{who(row)}</dd>
                  {row.targetId && <><dt>{A.target}</dt><dd><bdi dir="ltr">{row.targetType ? `${row.targetType}: ` : ""}{row.targetId}</bdi></dd></>}
                  {change && <><dt>{A.change}</dt><dd><bdi dir="ltr">{change}</bdi></dd></>}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {next && !failed && (
        <p>
          <AdminButton variant="secondary" onClick={more} aria-disabled={busy}>{A.more}</AdminButton>
        </p>
      )}
    </section>
  );
}
