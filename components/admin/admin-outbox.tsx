"use client";

// Admin Notification outbox screen (O19-L12, LND-ADM-05), read part. Lists
// GET /api/v1/admin/outbox (permission outbox:view), newest first, with a
// status filter. The list belongs to ONE applied filter: Show older and Try
// again reuse it. last_error is safe text from the server; the payload is
// never sent. Retrying from here comes later (outbox:retry).
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { parseUtc } from "./admin-leads";
import { AdminState } from "./admin-state";

export type OutboxRow = {
  id: number; eventType: string; aggregateRef: string | null; status: string; attempts: number;
  lastError: string | null; nextAttemptAt: string; createdAt: string; deliveredAt: string | null;
};
type Req = { status: string; before: string | null };
type Res = { kind: "ok"; rows: OutboxRow[]; next: string | null; channel: boolean; channelState: string } | { kind: "failed" } | { kind: "ended" };

async function load(req: Req): Promise<Res> {
  const q = new URLSearchParams({ limit: "25" });
  if (req.status) q.set("status", req.status);
  if (req.before) q.set("beforeId", req.before);
  try {
    const res = await fetch(`/api/v1/admin/outbox?${q.toString()}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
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

export function AdminOutbox({ t, locale, onSessionEnd }: { t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void }) {
  const O = t.outbox;
  const ids = useId();
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<OutboxRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [channel, setChannel] = useState(true);
  const [channelState, setChannelState] = useState("webhook");
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  const applied = useRef<Req>({ status: "", before: null });
  const lastFailed = useRef<Req | null>(null);

  const apply = useCallback((r: Res, append: boolean) => {
    setBusy(false);
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "failed") { setFailed(true); return; }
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
      {busy ? <AdminState kind="loading" t={t} message={O.loading} />
        : failed ? <AdminState kind="error" t={t} message={O.failed} onRetry={retry} />
        : <p className="admin-status" role="status" aria-live="polite">{O.count(rows.length)}</p>}
      {!busy && !failed && rows.length === 0 && <AdminState kind="empty" t={t} message={O.empty} />}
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
            </li>
          ))}
        </ul>
      )}
      {next && !failed && (
        <p>
          <button type="button" className="admin-button secondary" onClick={more} aria-disabled={busy}>{O.more}</button>
        </p>
      )}
      <p className="admin-hint">{O.readOnly}</p>
    </section>
  );
}
