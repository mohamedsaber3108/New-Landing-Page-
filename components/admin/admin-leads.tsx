"use client";

// Admin Leads screen (LND-ADM-03, order 019 s.11, matrix O19-L09), read part.
// Lists enquiries from GET /api/v1/admin/leads (real D1 rows, newest first),
// filtered by status and type, with how long each has waited. Personal data
// is shown only here, to a role with leads:view; every read is audited by the
// route. Nothing personal goes into the URL. Status change (role with
// leads:update-status) goes through the audited PATCH; assignment comes later
// (it needs an assignee column).
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { ListStatus } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { guardCopy } from "@/lib/admin/guard-copy";
import { useAdminToast } from "./ui/admin-toast";

type Lead = {
  id: number; reference: string; createdAt: string; kind: string; status: string;
  name: string; email: string; organization: string | null; message: string;
};
type Page = { leads: Lead[]; next: string | null };
type Result = { kind: "ok"; page: Page } | { kind: "failed" } | { kind: "ended" };

async function load(status: string, kind: string, before: string | null): Promise<Result> {
  const q = new URLSearchParams({ limit: "25" });
  if (status) q.set("status", status);
  if (kind) q.set("kind", kind);
  if (before) q.set("beforeId", before);
  try {
    const res = await fetch(`/api/v1/admin/leads?${q.toString()}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { leads?: Lead[] }; meta?: { nextCursor?: string } };
    if (!Array.isArray(json.data?.leads)) return { kind: "failed" };
    return { kind: "ok", page: { leads: json.data.leads, next: json.meta?.nextCursor ?? null } };
  } catch {
    return { kind: "failed" };
  }
}

type Exported = { kind: "ok"; blob: Blob; name: string; truncated: boolean } | { kind: "ended" } | { kind: "stepup" } | { kind: "limited"; minutes?: number } | { kind: "failed" };

/** Retry-After (seconds) as whole minutes, rounded up; undefined when missing or not a positive number. */
export function retryMinutes(header: string | null): number | undefined {
  const s = header === null || header.trim() === "" ? NaN : Number(header);
  return Number.isFinite(s) && s > 0 ? Math.ceil(s / 60) : undefined;
}

/** GET /api/v1/admin/leads/export with the filters the list shows (permission leads:export, step-up). */
async function fetchExport(status: string, kind: string, reason: string): Promise<Exported> {
  const q = new URLSearchParams();
  if (status) q.set("status", status);
  if (kind) q.set("kind", kind);
  try {
    // LM-ADM-13: the reason goes in a header (percent-encoded), never in the URL.
    const res = await fetch(`/api/v1/admin/leads/export?${q.toString()}`, {
      credentials: "same-origin", cache: "no-store", headers: { "x-export-reason": encodeURIComponent(reason) },
    });
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 429) return { kind: "limited", minutes: retryMinutes(res.headers.get("retry-after")) };
    if (res.status === 403) {
      // Only the step-up refusal asks for a fresh code; any other 403 is a plain failure.
      const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return body?.error?.code === "step_up_required" ? { kind: "stepup" } : { kind: "failed" };
    }
    if (!res.ok) return { kind: "failed" };
    const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "usam-leads.csv";
    return { kind: "ok", blob: await res.blob(), name, truncated: res.headers.get("x-export-truncated") === "true" };
  } catch {
    return { kind: "failed" };
  }
}

/** D1 CURRENT_TIMESTAMP is UTC without a zone (2026-11-30 18:05:00). */
export function parseUtc(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : value.replace(" ", "T") + "Z");
}

function utc(value: string, locale: AdminLocale): string {
  const d = parseUtc(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(d) + " UTC";
}

export function waited(value: string, now: number): { days: number; hours: number } | null {
  const t = parseUtc(value).getTime();
  if (Number.isNaN(t)) return null;
  const h = Math.max(0, Math.floor((now - t) / 3_600_000));
  return { days: Math.floor(h / 24), hours: h % 24 };
}


/** Change the status of one lead (PATCH /api/v1/admin/leads, audited write). */
function LeadStatusForm({ lead, L, onSaved, onSessionEnd }: {
  lead: Lead; L: AdminCopy["leads"]; onSaved: (status: string) => void; onSessionEnd: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(lead.status);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || value === lead.status) return;
    setSaving(true);
    setNote(L.saving);
    try {
      const res = await fetch("/api/v1/admin/leads", {
        method: "PATCH",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: lead.reference, status: value }),
      });
      if (res.status === 401) { onSessionEnd(); return; }
      if (res.status === 409) { setNote(L.conflict); return; }
      if (!res.ok) { setNote(L.saveFailed); return; }
      onSaved(value);
      setNote(L.saved(lead.reference, L.statuses[value as keyof typeof L.statuses] ?? value));
    } catch {
      setNote(L.saveFailed);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="admin-lead-status" onSubmit={save}>
      <label htmlFor={`${id}-s`}>{L.changeStatus}</label>
      <select id={`${id}-s`} value={value} onChange={(e) => setValue(e.target.value)}>
        {(Object.keys(L.statuses) as (keyof typeof L.statuses)[]).map((s) => <option key={s} value={s}>{L.statuses[s]}</option>)}
      </select>
      <button type="submit" className="admin-button secondary" aria-disabled={saving || value === lead.status}>{L.save}</button>
      <span className="admin-lead-note" role="status" aria-live="polite">{note}</span>
    </form>
  );
}

export function AdminLeads({ t, locale, onSessionEnd, canUpdate = false, canExport = false, onStepUp }: {
  t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void; canUpdate?: boolean; canExport?: boolean; onStepUp?: (retry: () => void) => void;
}) {
  const L = t.leads;
  const ids = useId();
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updated, setUpdated] = useState<number | undefined>();
  const [open, setOpen] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  const stepUp = useRef(onStepUp);
  useEffect(() => { stepUp.current = onStepUp; }, [onStepUp]);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState("");
  const toast = useAdminToast();
  const [askExport, setAskExport] = useState<{ status: string; kind: string } | null>(null);
  const exportBtn = useRef<HTMLButtonElement>(null);
  const G = guardCopy[locale];

  const apply = useCallback((r: Result, append: boolean) => {
    setBusy(false);
    setNow(Date.now());
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "failed") { setFailed(true); return; }
    setFailed(false);
    setUpdated(Date.now());
    setLeads((old) => (append ? [...old, ...r.page.leads] : r.page.leads));
    setNext(r.page.next);
  }, []);

  useEffect(() => {
    let live = true;
    void load("", "", null).then((r) => { if (live) apply(r, false); });
    return () => { live = false; };
  }, [apply]);

  // review-033: the list always belongs to ONE applied filter. "Show older"
  // and "Try again" reuse the request that made the list, never the menus.
  type Req = { status: string; kind: string; before: string | null };
  const applied = useRef<Req>({ status: "", kind: "", before: null });
  const lastFailed = useRef<Req | null>(null);
  const run = (req: Req) => {
    setBusy(true);
    void load(req.status, req.kind, req.before).then((r) => {
      lastFailed.current = r.kind === "failed" ? req : null;
      apply(r, req.before !== null);
    });
  };
  const show = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setOpen(null);
    setLeads([]);
    setNext(null);
    applied.current = { status, kind, before: null };
    run(applied.current);
  };
  const retry = () => {
    if (busy) return;
    run(lastFailed.current ?? { ...applied.current, before: null });
  };
  const more = () => {
    if (busy || !next) return;
    run({ status: applied.current.status, kind: applied.current.kind, before: next });
  };
  // Export the list that is on screen (the applied filters). A fresh code is
  // asked for once; after it is accepted the export is sent once more.
  const doExport = async (why: string, retried: boolean): Promise<void> => {
    setExporting(true);
    setExportNote(L.exporting);
    const r = await fetchExport(applied.current.status, applied.current.kind, why);
    setExporting(false);
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "stepup" && !retried && stepUp.current) {
      setExportNote("");
      stepUp.current(() => void doExport(why, true));
      return;
    }
    setExportNote("");
    if (r.kind === "limited") { toast.error(r.minutes ? L.exportLimitedIn(r.minutes) : L.exportLimited); return; }
    if (r.kind !== "ok") { toast.error(L.exportFailed); return; }
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(r.truncated ? L.exportTruncated : L.exportDone);
  };

  return (
    <section className="admin-leads" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{L.heading}</h2>
      <form className="admin-filters" onSubmit={show}>
        <label htmlFor={`${ids}-status`}>{L.status}</label>
        <select id={`${ids}-status`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{L.all}</option>
          {(Object.keys(L.statuses) as (keyof typeof L.statuses)[]).map((s) => <option key={s} value={s}>{L.statuses[s]}</option>)}
        </select>
        <label htmlFor={`${ids}-kind`}>{L.kind}</label>
        <select id={`${ids}-kind`} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">{L.all}</option>
          {(Object.keys(L.kinds) as (keyof typeof L.kinds)[]).map((k) => <option key={k} value={k}>{L.kinds[k]}</option>)}
        </select>
        <button type="submit" className="admin-button secondary" aria-disabled={busy}>{L.apply}</button>
      </form>
      {canExport && (
        <p>
          <button ref={exportBtn} type="button" className="admin-button secondary" onClick={() => { if (!exporting) setAskExport({ ...applied.current }); }} aria-disabled={exporting}>
            {exporting ? L.exporting : L.exportCsv}
          </button>{" "}
          <span className="admin-lead-note" role="status" aria-live="polite">{exportNote}</span>
        </p>
      )}
      {canExport && askExport && (
        <ReasonConfirm
          locale={locale} saving={false} confirmLabel={L.exportCsv} savingLabel={L.exporting} cancelLabel={G.cancel}
          title={L.exportCsv}
          preview={[
            [G.file, G.exportWhat],
            [G.filters, `${L.status}: ${askExport.status ? L.statuses[askExport.status as keyof typeof L.statuses] : G.all}; ${L.kind}: ${askExport.kind ? L.kinds[askExport.kind as keyof typeof L.kinds] : G.all}`],
            [G.rows, G.exportRows],
          ]}
          onConfirm={(why) => { setAskExport(null); exportBtn.current?.focus(); void doExport(why, false); }}
          onCancel={() => { setAskExport(null); exportBtn.current?.focus(); }}
        />
      )}
      <ListStatus t={t} locale={locale} busy={busy} failed={failed} rows={leads.length} loading={L.loading} failedText={L.failed} empty={L.empty} count={L.count(leads.length)} onRetry={retry} updatedAt={updated} />
      {leads.length > 0 && (
        <ul className="admin-lead-list" role="list">
          {leads.map((lead) => {
            const w = waited(lead.createdAt, now);
            const msgId = `${ids}-msg-${lead.id}`;
            const isOpen = open === lead.id;
            return (
              <li key={lead.id} className="admin-lead" data-status={lead.status}>
                <div className="admin-lead-head">
                  <h3><bdi dir="ltr">{lead.reference}</bdi></h3>
                  <span className="admin-tag">{L.statuses[lead.status as keyof typeof L.statuses] ?? lead.status}</span>
                  <span className="admin-tag">{L.kinds[lead.kind as keyof typeof L.kinds] ?? lead.kind}</span>
                </div>
                <dl className="admin-lead-facts">
                  <dt>{L.received}</dt>
                  <dd><time dateTime={lead.createdAt}>{utc(lead.createdAt, locale)}</time>{w && <> ({L.age(w.days, w.hours)})</>}</dd>
                  <dt>{L.from}</dt>
                  <dd dir="auto">{lead.name}</dd>
                  <dt>{L.email}</dt>
                  <dd dir="ltr">{lead.email}</dd>
                  {lead.organization && <><dt>{L.organization}</dt><dd dir="auto">{lead.organization}</dd></>}
                </dl>
                <button type="button" className="admin-link-button" aria-expanded={isOpen} aria-controls={msgId} onClick={() => setOpen(isOpen ? null : lead.id)}>
                  {isOpen ? L.hideMessage : L.showMessage}
                </button>
                <p id={msgId} className="admin-lead-message" hidden={!isOpen} dir="auto">{lead.message}</p>
                {canUpdate && (
                  <LeadStatusForm
                    lead={lead}
                    L={L}
                    onSessionEnd={() => ended.current()}
                    onSaved={(st) => setLeads((old) => old.map((l) => (l.id === lead.id ? { ...l, status: st } : l)))}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {next && !failed && (
        <p>
          <button type="button" className="admin-button secondary" onClick={more} aria-disabled={busy}>{L.more}</button>
        </p>
      )}
    </section>
  );
}
