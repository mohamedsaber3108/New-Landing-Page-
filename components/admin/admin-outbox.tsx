"use client";

// Admin Notification outbox screen (O19-L12, LND-ADM-05), read part. Lists
// GET /api/v1/admin/outbox (permission outbox:view), newest first, with a
// status filter. The list belongs to ONE applied filter: Show older and Try
// again reuse it. last_error is safe text from the server; the payload is
// never sent. R13b: a role with outbox:retry can put an event that gave up
// (dead letter or failed) back in the queue; the next worker run sends it.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { parseUtc } from "./admin-leads";
import { ListStatus } from "./admin-state";

export type OutboxRow = {
  id: number; eventType: string; aggregateRef: string | null; status: string; attempts: number;
  lastError: string | null; nextAttemptAt: string; createdAt: string; deliveredAt: string | null;
};
type Req = { status: string; before: string | null };
type Res = { kind: "ok"; rows: OutboxRow[]; next: string | null; channel: boolean; channelState: string } | { kind: "failed" } | { kind: "forbidden" } | { kind: "ended" };

async function load(req: Req): Promise<Res> {
  const q = new URLSearchParams({ limit: "25" });
  if (req.status) q.set("status", req.status);
  if (req.before) q.set("beforeId", req.before);
  try {
    const res = await fetch(`/api/v1/admin/outbox?${q.toString()}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 403) return { kind: "forbidden" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { events?: OutboxRow[]; channelConfigured?: boolean; channelState?: string }; meta?: { nextCursor?: string } };
    if (!Array.isArray(json.data?.events)) return { kind: "failed" };
    return { kind: "ok", rows: json.data.events, next: json.meta?.nextCursor ?? null, channel: json.data.channelConfigured !== false, channelState: json.data.channelState ?? "webhook" };
  } catch {
    return { kind: "failed" };
  }
}

function utc(value: string | null, locale: AdminLocale): string {
  if (!value) return "—";
  const d = parseUtc(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(d) + " UTC";
}

/** R13b: only events that gave up can be put back in the queue (the server checks again). */
export function canRetryOutbox(status: string): boolean {
  return status === "dead_letter" || status === "failed";
}

/** Put one event back in the queue (POST /api/v1/admin/outbox/retry, audited write). */
function RetryButton({ row, O, onDone, onSessionEnd, setNote }: {
  row: OutboxRow; O: AdminCopy["outbox"]; onDone: () => void; onSessionEnd: () => void; setNote: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setNote(O.retrying);
    try {
      const res = await fetch("/api/v1/admin/outbox/retry", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id }),
      });
      if (res.status === 401) { onSessionEnd(); return; }
      if (res.status === 409) { setNote(O.retryConflict); return; }
      if (!res.ok) { setNote(O.retryFailed); return; }
      setNote(O.retried);
      onDone();
    } catch {
      setNote(O.retryFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <p>
      <button type="button" className="admin-button secondary" onClick={() => void go()} aria-disabled={busy}>{O.resend}</button>
    </p>
  );
}

export function AdminOutbox({ t, locale, onSessionEnd, canRetry = false }: { t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void; canRetry?: boolean }) {
  const O = t.outbox;
  const ids = useId();
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<OutboxRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  // The filter of the list on screen, as state (not read from a ref in render).
  const [appliedStatus, setAppliedStatus] = useState("");
  const [channel, setChannel] = useState(true);
  const [channelState, setChannelState] = useState("webhook");
  // One status line for retries: it stays after the row's button goes away.
  const [retryNote, setRetryNote] = useState("");
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  const applied = useRef<Req>({ status: "", before: null });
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
    setChannel(r.channel);
    setChannelState(r.channelState);
    setRows((old) => (append ? [...old, ...r.rows] : r.rows));
    setNext(r.next);
  }, []);

  useEffect(() => {
    let live = true;
    void load(applied.current).then((r) => { if (live) apply(r, false); });
    return () => { live = false; };
  }, [apply]);

  const run = (req: Req) => {
    setBusy(true);
    void load(req).then((r) => {
      lastFailed.current = r.kind === "failed" ? req : null;
      apply(r, req.before !== null);
    });
  };
  const show = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setRows([]);
    setNext(null);
    applied.current = { status, before: null };
    setAppliedStatus(status);
    run(applied.current);
  };
  const retry = () => { if (!busy) run(lastFailed.current ?? { ...applied.current, before: null }); };
  const more = () => { if (!busy && next) run({ status: applied.current.status, before: next }); };

  return (
    <section className="admin-outbox" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{O.heading}</h2>
      <p>{O.intro}</p>
      {!channel && <p className="admin-hint" role="note">{channelState === "invalid_webhook" ? O.noChannelHttp : O.noChannel}</p>}
      <form className="admin-filters" onSubmit={show}>
        <label htmlFor={`${ids}-status`}>{O.status}</label>
        <select id={`${ids}-status`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{O.all}</option>
          {(Object.keys(O.statuses) as (keyof typeof O.statuses)[]).map((s) => <option key={s} value={s}>{O.statuses[s]}</option>)}
        </select>
        <button type="submit" className="admin-button secondary" aria-disabled={busy}>{O.apply}</button>
      </form>
      <ListStatus t={t} locale={locale} busy={busy} failed={failed} rows={rows.length} loading={O.loading} failedText={O.failed} empty={O.empty} count={O.count(rows.length)} onRetry={retry} forbidden={forbidden} note={status !== appliedStatus ? t.states.filtersPending : undefined} />
      {canRetry && <p className="admin-lead-note" role="status" aria-live="polite">{retryNote}</p>}
      {rows.length > 0 && (
        // role=list kept: Safari/VoiceOver drops list semantics when list-style is none.
        <ul className="admin-audit-list" role="list">
          {rows.map((row) => (
            <li key={row.id} className={"admin-audit-row result-" + (row.status === "failed" || row.status === "dead_letter" ? "failed" : "success")} data-status={row.status}>
              <div className="admin-lead-head">
                <h3>{O.types[row.eventType] ?? row.eventType}</h3>
                <span className="admin-tag">{O.statuses[row.status as keyof typeof O.statuses] ?? row.status}</span>
              </div>
              <dl className="admin-lead-facts">
                <dt>{O.created}</dt>
                <dd><time dateTime={row.createdAt}>{utc(row.createdAt, locale)}</time></dd>
                {row.aggregateRef && <><dt>{O.reference}</dt><dd><bdi dir="ltr">{row.aggregateRef}</bdi></dd></>}
                <dt>{O.attempts}</dt>
                <dd dir="ltr">{String(Number(row.attempts))}</dd>
                {row.deliveredAt
                  ? <><dt>{O.delivered}</dt><dd><time dateTime={row.deliveredAt}>{utc(row.deliveredAt, locale)}</time></dd></>
                  : (row.status === "pending" || row.status === "failed") && <><dt>{O.nextTry}</dt><dd><time dateTime={row.nextAttemptAt}>{utc(row.nextAttemptAt, locale)}</time></dd></>}
                {row.lastError && <><dt>{O.lastError}</dt><dd><bdi dir="ltr">{row.lastError}</bdi></dd></>}
              </dl>
              {canRetry && canRetryOutbox(row.status) && (
                <RetryButton
                  row={row}
                  O={O}
                  onSessionEnd={() => ended.current()}
                  setNote={setRetryNote}
                  onDone={() => setRows((old) => old.map((r) => (r.id === row.id ? { ...r, status: "pending", attempts: 0 } : r)))}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {next && !failed && (
        <p>
          <button type="button" className="admin-button secondary" onClick={more} aria-disabled={busy}>{O.more}</button>
        </p>
      )}
      <p className="admin-hint">{canRetry ? O.retryHint : O.readOnly}</p>
    </section>
  );
}
