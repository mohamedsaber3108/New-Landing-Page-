"use client";

// Admin Leads screen (LND-ADM-03, order 019 s.11, matrix O19-L09), read part.
// Lists enquiries from GET /api/v1/admin/leads (real D1 rows, newest first),
// filtered by status and type, with how long each has waited. Personal data
// is shown only here, to a role with leads:view; every read is audited by the
// route. Nothing personal goes into the URL. Status change (role with
// leads:update-status) goes through the audited PATCH. Assignment (ADM-06,
// role with leads:assign) goes through the audited PATCH /api/v1/admin/leads/assign;
// the staff names come from GET on the same route (active staff only).
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { StatusBadge } from "./ui/admin-status-badge";
import { leadTone } from "@/lib/admin/status-tone";
import { AdminTime } from "./ui/admin-time";
import { AdminLeadDetail } from "./admin-lead-detail";
import { leadsWorkCopy } from "@/lib/admin/leads-work-copy";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { ListStatus } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { guardCopy } from "@/lib/admin/guard-copy";
import { useAdminToast } from "./ui/admin-toast";

type Lead = {
  id: number; reference: string; createdAt: string; kind: string; status: string;
  name: string; email: string; organization: string | null; message: string;
  assignedStaffId?: number | null;
};
type Staff = { id: number; displayName: string };
type Page = { leads: Lead[]; next: string | null };
type Result = { kind: "ok"; page: Page } | { kind: "failed" } | { kind: "forbidden" } | { kind: "ended" };

async function load(status: string, kind: string, before: string | null, assignee = ""): Promise<Result> {
  const q = new URLSearchParams({ limit: "25" });
  if (status) q.set("status", status);
  if (kind) q.set("kind", kind);
  if (assignee) q.set("assignee", assignee);
  if (before) q.set("beforeId", before);
  try {
    const res = await fetch(`/api/v1/admin/leads?${q.toString()}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 403) return { kind: "forbidden" };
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
async function fetchExport(status: string, kind: string, reason: string, assignee = ""): Promise<Exported> {
  const q = new URLSearchParams();
  if (status) q.set("status", status);
  if (kind) q.set("kind", kind);
  if (assignee) q.set("assignee", assignee);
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
  // PR 34 L2: a ref, so a double click in one tick cannot send a second PATCH
  // (state from the first click is not visible to the second one yet).
  const inFlight = useRef(false);
  const [note, setNote] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    if (value === lead.status) { setNote(L.noChange); return; } // PR 34 L6: say why nothing happened
    inFlight.current = true;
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
      inFlight.current = false;
      setSaving(false);
    }
  };
  return (
    <form className="admin-lead-status" onSubmit={save}>
      <label htmlFor={`${id}-s`}>{L.changeStatus}</label>
      <select id={`${id}-s`} value={value} onChange={(e) => setValue(e.target.value)}>
        {(Object.keys(L.statuses) as (keyof typeof L.statuses)[]).map((s) => <option key={s} value={s}>{L.statuses[s]}</option>)}
      </select>
      {/* Not aria-disabled on the same value: pressing it says why nothing is saved (L6). */}
      <button type="submit" className="admin-button secondary" aria-disabled={saving}>{L.save}</button>
      <span className="admin-lead-note" role="status" aria-live="polite">{note}</span>
    </form>
  );
}

/** Active staff for the assignee picker; [] when the list cannot be read (assignment then stays hidden). */
async function loadStaff(): Promise<Staff[] | "ended"> {
  try {
    const res = await fetch("/api/v1/admin/leads/assign", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { staff?: Staff[] } };
    return Array.isArray(json.data?.staff) ? json.data.staff : [];
  } catch {
    return [];
  }
}

/** Display name for a staff id, or the plain id when the person is no longer active. */
export function staffName(id: number | null | undefined, staff: Staff[], nobody: string): string {
  if (id == null) return nobody;
  return staff.find((s) => s.id === id)?.displayName ?? `#${id}`;
}

/** Assign one lead (PATCH /api/v1/admin/leads/assign, audited write). */
function LeadAssignForm({ lead, L, staff, onSaved, onSessionEnd }: {
  lead: Lead; L: AdminCopy["leads"]; staff: Staff[]; onSaved: (assigneeId: number | null) => void; onSessionEnd: () => void;
}) {
  const id = useId();
  const current = lead.assignedStaffId ?? null;
  const [value, setValue] = useState(current === null ? "" : String(current));
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const chosen = value === "" ? null : Number(value);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || chosen === current) return;
    setSaving(true);
    setNote(L.saving);
    try {
      const res = await fetch("/api/v1/admin/leads/assign", {
        method: "PATCH",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: lead.reference, assigneeId: chosen }),
      });
      if (res.status === 401) { onSessionEnd(); return; }
      if (res.status === 409) { setNote(L.assignConflict); return; }
      if (!res.ok) { setNote(L.assignFailed); return; }
      onSaved(chosen);
      setNote(L.assigned(lead.reference, staffName(chosen, staff, L.unassigned)));
    } catch {
      setNote(L.assignFailed);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="admin-lead-status" onSubmit={save}>
      <label htmlFor={`${id}-a`}>{L.assignee}</label>
      <select id={`${id}-a`} value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">{L.unassigned}</option>
        {staff.map((s) => <option key={s.id} value={String(s.id)}>{s.displayName}</option>)}
      </select>
      <button type="submit" className="admin-button secondary" aria-disabled={saving || chosen === current}>{L.assign}</button>
      <span className="admin-lead-note" role="status" aria-live="polite">{note}</span>
    </form>
  );
}

export function AdminLeads({ t, locale, onSessionEnd, canUpdate = false, canAssign = false, canExport = false, onStepUp, leadId = null, onOpenLead }: {
  t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void; canUpdate?: boolean; canAssign?: boolean; canExport?: boolean; onStepUp?: (retry: () => void) => void;
  /** P1.3: /admin/leads/<id> shows one lead. */
  leadId?: number | null; onOpenLead?: (id: number | null) => void;
}) {
  const L = t.leads;
  const W = leadsWorkCopy[locale];
  const [query, setQuery] = useState("");
  const ids = useId();
  // The Overview links here with ?status= and ?assignee= (no personal data in the address).
  const [start] = useState(() => {
    const q = typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
    const st = q.get("status") ?? "";
    const as = q.get("assignee") ?? "";
    return { status: /^[a-z_]{1,20}$/.test(st) ? st : "", assignee: /^(none|\d{1,9})$/.test(as) ? as : "" };
  });
  const [status, setStatus] = useState(start.status);
  const [kind, setKind] = useState("");
  const [assignee, setAssignee] = useState(start.assignee);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  // The filters of the list on screen, as state (not read from a ref in render).
  const [appliedKey, setAppliedKey] = useState(`${start.status}||${start.assignee}`);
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
  const [askExport, setAskExport] = useState<{ status: string; kind: string; assignee: string } | null>(null);
  const exportBtn = useRef<HTMLButtonElement>(null);
  const G = guardCopy[locale];

  // PR 35 low: a late answer after the screen is gone does nothing (no state change, no late session end).
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const apply = useCallback((r: Result, append: boolean) => {
    if (!alive.current) return;
    setBusy(false);
    setNow(Date.now());
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "forbidden") { setForbidden(true); setFailed(true); return; }
    if (r.kind === "failed") { setForbidden(false); setFailed(true); return; }
    setForbidden(false);
    setFailed(false);
    setUpdated(Date.now());
    setLeads((old) => (append ? [...old, ...r.page.leads] : r.page.leads));
    setNext(r.page.next);
  }, []);

  useEffect(() => {
    let live = true;
    void load(start.status, "", null, start.assignee).then((r) => { if (live) apply(r, false); });
    void loadStaff().then((s) => {
      if (!live) return;
      if (s === "ended") { ended.current(); return; }
      setStaff(s);
    });
    return () => { live = false; };
  }, [apply]);

  // review-033: the list always belongs to ONE applied filter. "Show older"
  // and "Try again" reuse the request that made the list, never the menus.
  type Req = { status: string; kind: string; assignee: string; before: string | null };
  const applied = useRef<Req>({ status: start.status, kind: "", assignee: start.assignee, before: null });
  const lastFailed = useRef<Req | null>(null);
  const run = (req: Req) => {
    setBusy(true);
    void load(req.status, req.kind, req.before, req.assignee).then((r) => {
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
    applied.current = { status, kind, assignee, before: null };
    setAppliedKey(`${status}|${kind}|${assignee}`);
    run(applied.current);
  };
  const retry = () => {
    if (busy) return;
    run(lastFailed.current ?? { ...applied.current, before: null });
  };
  const more = () => {
    if (busy || !next) return;
    run({ ...applied.current, before: next });
  };
  // Export the list that is on screen (the applied filters). A fresh code is
  // asked for once; after it is accepted the export is sent once more.
  const doExport = async (why: string, retried: boolean): Promise<void> => {
    setExporting(true);
    setExportNote(L.exporting);
    const r = await fetchExport(applied.current.status, applied.current.kind, why, applied.current.assignee);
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

  // PR 35 low: a filter menu that differs from the applied list says so.
  const pending = `${status}|${kind}|${assignee}` !== appliedKey;

  if (leadId !== null) {
    return (
      <AdminLeadDetail
        id={leadId} t={t} locale={locale} canNote={canUpdate} onSessionEnd={() => ended.current()}
        onBack={() => onOpenLead?.(null)}
        renderForms={(lead, change) => (
          <>
            {canUpdate && <LeadStatusForm lead={lead} L={L} onSessionEnd={() => ended.current()} onSaved={(st) => change({ status: st })} />}
            {canAssign && <LeadAssignForm lead={lead} L={L} staff={staff} onSessionEnd={() => ended.current()} onSaved={(a) => change({ assignedStaffId: a })} />}
          </>
        )}
      />
    );
  }

  // P6.6: in-memory search over the loaded rows, and leads that share an e-mail.
  const q = query.trim().toLocaleLowerCase();
  const shown = q ? leads.filter((l) => [l.reference, l.name, l.email, l.organization ?? ""].some((v) => v.toLocaleLowerCase().includes(q))) : leads;
  const sameEmail = new Map<string, number>();
  for (const l of leads) { const k = l.email.trim().toLocaleLowerCase(); sameEmail.set(k, (sameEmail.get(k) ?? 0) + 1); }
  return (
    <section className="admin-leads" aria-labelledby="admin-page-title" aria-busy={busy}>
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
        <label htmlFor={`${ids}-assignee`}>{L.assignee}</label>
        <select id={`${ids}-assignee`} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">{L.all}</option>
          <option value="none">{L.unassigned}</option>
          {staff.map((s) => <option key={s.id} value={String(s.id)}>{s.displayName}</option>)}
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
            [G.filters, `${L.status}: ${askExport.status ? L.statuses[askExport.status as keyof typeof L.statuses] : G.all}; ${L.kind}: ${askExport.kind ? L.kinds[askExport.kind as keyof typeof L.kinds] : G.all}; ${L.assignee}: ${askExport.assignee === "" ? G.all : askExport.assignee === "none" ? L.unassigned : staffName(Number(askExport.assignee), staff, L.unassigned)}`],
            [G.rows, G.exportRows],
          ]}
          onConfirm={(why) => { setAskExport(null); exportBtn.current?.focus(); void doExport(why, false); }}
          onCancel={() => { setAskExport(null); exportBtn.current?.focus(); }}
        />
      )}
      <ListStatus t={t} locale={locale} busy={busy} failed={failed} rows={leads.length} loading={L.loading} failedText={L.failed} empty={L.empty} count={L.count(leads.length)} onRetry={retry} updatedAt={updated} forbidden={forbidden} note={pending ? t.states.filtersPending : undefined} />
      {leads.length > 0 && (
        <div className="admin-field admin-lead-search">
          <label htmlFor={`${ids}-q`}>{W.search}</label>
          <input id={`${ids}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-describedby={`${ids}-qh`} data-main-action="" />
          <p id={`${ids}-qh`} className="admin-hint">{W.searchHint}</p>
          {q && <p className="admin-hint" role="status">{W.shownOf(shown.length, leads.length)}</p>}
        </div>
      )}
      {leads.length > 0 && (
        <ul className="admin-lead-list" role="list">
          {shown.map((lead) => {
            const dup = (sameEmail.get(lead.email.trim().toLocaleLowerCase()) ?? 1) - 1;
            const msgId = `${ids}-msg-${lead.id}`;
            const isOpen = open === lead.id;
            return (
              <li key={lead.id} className="admin-lead" data-status={lead.status}>
                <div className="admin-lead-head">
                  <h2><bdi dir="ltr">{lead.reference}</bdi></h2>
                  <StatusBadge tone={leadTone(lead.status)}>{L.statuses[lead.status as keyof typeof L.statuses] ?? lead.status}</StatusBadge>
                  <span className="admin-tag">{L.kinds[lead.kind as keyof typeof L.kinds] ?? lead.kind}</span>
                  {dup > 0 && <span className="admin-tag" data-duplicate="">{W.duplicate(dup)}</span>}
                </div>
                <dl className="admin-lead-facts">
                  <dt>{L.received}</dt>
                  <dd><AdminTime iso={lead.createdAt} locale={locale} /></dd>
                  <dt>{L.from}</dt>
                  <dd dir="auto">{lead.name}</dd>
                  <dt>{L.email}</dt>
                  <dd dir="ltr">{lead.email}</dd>
                  {lead.organization && <><dt>{L.organization}</dt><dd dir="auto">{lead.organization}</dd></>}
                  <dt>{L.assignee}</dt>
                  <dd dir="auto">{staffName(lead.assignedStaffId, staff, L.unassigned)}</dd>
                </dl>
                <button type="button" className="admin-link-button" aria-expanded={isOpen} aria-controls={msgId} onClick={() => setOpen(isOpen ? null : lead.id)}>
                  {isOpen ? L.hideMessage : L.showMessage}
                </button>
                <p id={msgId} className="admin-lead-message" hidden={!isOpen} dir="auto">{lead.message}</p>
                <p>
                  <a className="admin-link-button" href={`/admin/leads/${lead.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || !onOpenLead) return; e.preventDefault(); onOpenLead(lead.id); }}>
                    {W.openDetails}<span className="sr-only">: {lead.reference}</span>
                  </a>
                </p>
                {canUpdate && (
                  <LeadStatusForm
                    lead={lead}
                    L={L}
                    onSessionEnd={() => ended.current()}
                    onSaved={(st) => setLeads((old) => old.map((l) => (l.id === lead.id ? { ...l, status: st } : l)))}
                  />
                )}
                {canAssign && (
                  <LeadAssignForm
                    lead={lead}
                    L={L}
                    staff={staff}
                    onSessionEnd={() => ended.current()}
                    onSaved={(a) => setLeads((old) => old.map((l) => (l.id === lead.id ? { ...l, assignedStaffId: a } : l)))}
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
