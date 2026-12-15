"use client";

// Admin Privacy requests and Consent records screens (O19-L10, order 019
// s.11), read part. Privacy requests come from GET /api/v1/admin/privacy-requests
// (permission privacy_requests:view; only the fields shown here, newest
// first, every read audited by the route). Consent records are counts from
// GET /api/v1/admin/consent (permission consent:view): no names, no per-person
// rows. Changing a request (status, identity check, assignee, note; R13a) goes
// through the audited PATCH (permission privacy_requests:answer); the screen
// offers only moves the workflow allows (lib/privacy-workflow.ts), the server
// checks again. Nothing personal goes into the URL.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { parseUtc, waited } from "./admin-leads";
import { AdminState, AdminZone, ListStatus } from "./admin-state";
import { SENSITIVE_TYPES, nextStatuses } from "@/lib/privacy-workflow";

export type PrivacyRow = {
  id: number; reference: string; createdAt: string; requestType: string; status: string; identityVerified: boolean | number;
  name: string; email: string; relatedReference: string | null; locale: string; message: string | null;
};

type WorkBody = { reference: string; status?: string; identityVerified?: boolean; assignedTo?: string | null; staffNote?: string | null };

/** Only the fields that differ from the row, so an unchanged form sends nothing. */
export function workChanges(row: PrivacyRow, form: { status: string; verified: boolean; assignedTo: string; note: string }): WorkBody | null {
  const body: WorkBody = { reference: row.reference };
  const wasVerified = row.identityVerified === true || row.identityVerified === 1;
  if (form.status && form.status !== row.status) body.status = form.status;
  if (form.verified !== wasVerified) body.identityVerified = form.verified;
  // Assignee and note are write-only (the list never returns them, judges PR #44):
  // a filled field replaces the saved value, an empty one leaves it.
  if (form.assignedTo.trim()) body.assignedTo = form.assignedTo.trim();
  if (form.note.trim()) body.staffNote = form.note.trim();
  return Object.keys(body).length > 1 ? body : null;
}

/** Change one request (PATCH /api/v1/admin/privacy-requests, audited write). */
function PrivacyWorkForm({ row, P, onSaved, onSessionEnd }: {
  row: PrivacyRow; P: AdminCopy["privacy"]; onSaved: (next: PrivacyRow) => void; onSessionEnd: () => void;
}) {
  const id = useId();
  const wasVerified = row.identityVerified === true || row.identityVerified === 1;
  const [status, setStatus] = useState("");
  const [verified, setVerified] = useState(wasVerified);
  const [assignedTo, setAssignedTo] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const options = nextStatuses(row.status, row.requestType, verified);
  const gated = SENSITIVE_TYPES.has(row.requestType) && !verified;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const body = workChanges(row, { status, verified, assignedTo, note });
    if (!body) { setMsg(P.noChange); return; }
    setSaving(true);
    setMsg(P.saving);
    try {
      const res = await fetch("/api/v1/admin/privacy-requests", {
        method: "PATCH", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (res.status === 401) { onSessionEnd(); return; }
      if (res.status === 409) { setMsg(P.conflict); return; }
      if (res.status === 422) { setMsg(P.gate); return; }
      if (!res.ok) { setMsg(P.saveFailed); return; }
      onSaved({ ...row, status: body.status ?? row.status, identityVerified: verified });
      setStatus("");
      setNote("");
      setAssignedTo("");
      setMsg(P.saved(row.reference));
    } catch {
      setMsg(P.saveFailed);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="admin-privacy-work" onSubmit={save} aria-labelledby={`${id}-h`}>
      <h4 id={`${id}-h`}>{P.work}</h4>
      {options.length > 0 && (
        <p>
          <label htmlFor={`${id}-s`}>
            {P.nextStatus}{" "}
            <select id={`${id}-s`} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">{P.keepStatus}</option>
              {options.map((s) => <option key={s} value={s}>{P.statuses[s as keyof typeof P.statuses] ?? s}</option>)}
            </select>
          </label>
        </p>
      )}
      <p>
        <label htmlFor={`${id}-v`}>
          <input id={`${id}-v`} type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />{" "}
          {P.identityChecked}
        </label>
      </p>
      {gated && <p className="admin-hint">{P.gate}</p>}
      <p>
        <label htmlFor={`${id}-a`}>
          {P.assignedTo}{" "}
          <input id={`${id}-a`} type="text" maxLength={120} value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} dir="auto" />
        </label>
      </p>
      <p>
        <label htmlFor={`${id}-n`}>
          {P.note}<br />
          <textarea id={`${id}-n`} maxLength={2000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} dir="auto" />
        </label>
      </p>
      <p>
        <button type="submit" className="admin-button secondary" aria-disabled={saving}>{P.save}</button>{" "}
        <span className="admin-lead-note" role="status" aria-live="polite">{msg}</span>
      </p>
    </form>
  );
}
type Req = { status: string; before: string | null };
type Res = { kind: "ok"; rows: PrivacyRow[]; next: string | null } | { kind: "failed" } | { kind: "ended" };

async function loadRequests(req: Req): Promise<Res> {
  const q = new URLSearchParams({ limit: "25" });
  if (req.status) q.set("status", req.status);
  if (req.before) q.set("beforeId", req.before);
  try {
    const res = await fetch(`/api/v1/admin/privacy-requests?${q.toString()}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { requests?: PrivacyRow[] }; meta?: { nextCursor?: string } };
    if (!Array.isArray(json.data?.requests)) return { kind: "failed" };
    return { kind: "ok", rows: json.data.requests, next: json.meta?.nextCursor ?? null };
  } catch {
    return { kind: "failed" };
  }
}

function utc(value: string, locale: AdminLocale): string {
  const d = parseUtc(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(d) + " UTC";
}

export function AdminPrivacy({ t, locale, onSessionEnd, canAnswer = false }: { t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void; canAnswer?: boolean }) {
  const P = t.privacy;
  const L = t.leads;
  const ids = useId();
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<PrivacyRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  // The list belongs to ONE applied filter: Show older and Try again reuse it.
  const applied = useRef<Req>({ status: "", before: null });
  const lastFailed = useRef<Req | null>(null);

  const apply = useCallback((r: Res, append: boolean) => {
    setBusy(false);
    setNow(Date.now());
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "failed") { setFailed(true); return; }
    setFailed(false);
    setRows((old) => (append ? [...old, ...r.rows] : r.rows));
    setNext(r.next);
  }, []);

  useEffect(() => {
    let live = true;
    void loadRequests(applied.current).then((r) => { if (live) apply(r, false); });
    return () => { live = false; };
  }, [apply]);

  const run = (req: Req) => {
    setBusy(true);
    void loadRequests(req).then((r) => {
      lastFailed.current = r.kind === "failed" ? req : null;
      apply(r, req.before !== null);
    });
  };
  const show = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setOpen(null);
    setRows([]);
    setNext(null);
    applied.current = { status, before: null };
    run(applied.current);
  };
  const retry = () => { if (!busy) run(lastFailed.current ?? { ...applied.current, before: null }); };
  const more = () => { if (!busy && next) run({ status: applied.current.status, before: next }); };

  return (
    <section className="admin-privacy" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{P.heading}</h2>
      <p>{P.intro}</p>
      <form className="admin-filters" onSubmit={show}>
        <label htmlFor={`${ids}-status`}>{P.status}</label>
        <select id={`${ids}-status`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{P.all}</option>
          {(Object.keys(P.statuses) as (keyof typeof P.statuses)[]).map((s) => <option key={s} value={s}>{P.statuses[s]}</option>)}
        </select>
        <button type="submit" className="admin-button secondary" aria-disabled={busy}>{P.apply}</button>
      </form>
      <ListStatus t={t} locale={locale} busy={busy} failed={failed} rows={rows.length} loading={P.loading} failedText={P.failed} empty={P.empty} count={P.count(rows.length)} onRetry={retry} />
      {rows.length > 0 && (
        <ul className="admin-lead-list" role="list">
          {rows.map((row) => {
            const w = waited(row.createdAt, now);
            const msgId = `${ids}-msg-${row.id}`;
            const isOpen = open === row.id;
            const verified = row.identityVerified === true || row.identityVerified === 1;
            return (
              <li key={row.id} className="admin-lead" data-status={row.status}>
                <div className="admin-lead-head">
                  <h3><bdi dir="ltr">{row.reference}</bdi></h3>
                  <span className="admin-tag">{P.statuses[row.status as keyof typeof P.statuses] ?? row.status}</span>
                  <span className="admin-tag">{P.types[row.requestType as keyof typeof P.types] ?? row.requestType}</span>
                  <span className="admin-tag">{verified ? P.verified : P.notVerified}</span>
                </div>
                <dl className="admin-lead-facts">
                  <dt>{P.received}</dt>
                  <dd><time dateTime={row.createdAt}>{utc(row.createdAt, locale)}</time>{w && <> ({L.age(w.days, w.hours)})</>}</dd>
                  <dt>{P.from}</dt>
                  <dd dir="auto">{row.name}</dd>
                  <dt>{P.email}</dt>
                  <dd dir="ltr">{row.email}</dd>
                  {row.relatedReference && <><dt>{P.related}</dt><dd><bdi dir="ltr">{row.relatedReference}</bdi></dd></>}
                  <dt>{P.language}</dt>
                  <dd>{P.languages[row.locale as keyof typeof P.languages] ?? row.locale}</dd>
                </dl>
                {row.message && (
                  <>
                    <button type="button" className="admin-link-button" aria-expanded={isOpen} aria-controls={msgId} onClick={() => setOpen(isOpen ? null : row.id)}>
                      {isOpen ? P.hideMessage : P.showMessage}
                    </button>
                    <p id={msgId} className="admin-lead-message" dir="auto" hidden={!isOpen}>{row.message}</p>
                  </>
                )}
                {canAnswer && (
                  <PrivacyWorkForm
                    key={row.id}
                    row={row}
                    P={P}
                    onSessionEnd={() => ended.current()}
                    onSaved={(nextRow) => setRows((old) => old.map((r) => (r.id === row.id ? nextRow : r)))}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {next && !failed && (
        <p>
          <button type="button" className="admin-button secondary" onClick={more} aria-disabled={busy}>{P.more}</button>
        </p>
      )}
      {!canAnswer && <p className="admin-hint">{P.readOnly}</p>}
    </section>
  );
}

type TypeRow = { eventType: string; status: string; count: number };
type VersionRow = { policyType: string | null; policyVersion: string | null; count: number };
type Summary = { kind: "ok"; byType: TypeRow[]; byVersion: VersionRow[] } | { kind: "failed" } | { kind: "ended" };

async function loadConsent(): Promise<Summary> {
  try {
    const res = await fetch("/api/v1/admin/consent", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { byType?: TypeRow[]; byVersion?: VersionRow[] } };
    if (!Array.isArray(json.data?.byType) || !Array.isArray(json.data?.byVersion)) return { kind: "failed" };
    return { kind: "ok", byType: json.data.byType, byVersion: json.data.byVersion };
  } catch {
    return { kind: "failed" };
  }
}

export function AdminConsent({ t, onSessionEnd }: { t: AdminCopy; onSessionEnd: () => void }) {
  const C = t.consent;
  const ids = useId();
  const [data, setData] = useState<Summary | null>(null);
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  const take = useCallback((r: Summary) => {
    if (r.kind === "ended") { ended.current(); return; }
    setData(r);
  }, []);
  useEffect(() => {
    let live = true;
    void loadConsent().then((r) => { if (live) take(r); });
    return () => { live = false; };
  }, [take]);
  const retry = () => { setData(null); void loadConsent().then(take); };
  const busy = data === null;
  const nf = (n: number) => String(Number(n));

  return (
    <section className="admin-consent" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{C.heading}</h2>
      <p>{C.intro}</p>
      <AdminZone live={busy ? <AdminState kind="loading" t={t} message={C.loading} /> : data?.kind === "ok" && data.byType.length === 0 ? <AdminState kind="empty" t={t} message={C.empty} /> : null}>
        {data?.kind === "failed" && <AdminState kind="error" t={t} message={C.failed} onRetry={retry} />}
      </AdminZone>
      {data?.kind === "ok" && data.byType.length > 0 && (
        <>
          <h3 id={`${ids}-t1`}>{C.byType}</h3>
          <table className="admin-table" aria-labelledby={`${ids}-t1`}>
            <thead><tr><th scope="col">{C.event}</th><th scope="col">{C.result}</th><th scope="col">{C.count}</th></tr></thead>
            <tbody>
              {data.byType.map((r) => (
                <tr key={`${r.eventType}-${r.status}`}>
                  <td>{C.events[r.eventType as keyof typeof C.events] ?? r.eventType}</td>
                  <td>{C.statuses[r.status as keyof typeof C.statuses] ?? r.status}</td>
                  <td dir="ltr">{nf(r.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3 id={`${ids}-t2`}>{C.byVersion}</h3>
          <table className="admin-table" aria-labelledby={`${ids}-t2`}>
            <thead><tr><th scope="col">{C.policy}</th><th scope="col">{C.version}</th><th scope="col">{C.count}</th></tr></thead>
            <tbody>
              {data.byVersion.map((r) => (
                <tr key={`${r.policyType ?? "-"}-${r.policyVersion ?? "-"}`}>
                  <td>{r.policyType ? C.policies[r.policyType] ?? r.policyType : "—"}</td>
                  <td>{r.policyVersion ? <bdi dir="ltr">{r.policyVersion}</bdi> : C.noVersion}</td>
                  <td dir="ltr">{nf(r.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
