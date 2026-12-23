"use client";

// P1.3 / P1.7 / P6.6: one lead on its own address (/admin/leads/<id>), with a breadcrumb, the facts,
// the message, status and assignee, internal notes with @mentions, and reply templates to copy.
// The id in the address is a number only; nothing personal is in the URL.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { leadsWorkCopy } from "@/lib/admin/leads-work-copy";
import { shellCopy } from "@/lib/admin/shell-copy";
import { sectionPath } from "@/lib/admin/nav";
import { leadTone } from "@/lib/admin/status-tone";
import { StatusBadge } from "./ui/admin-status-badge";
import { AdminTime } from "./ui/admin-time";

export type DetailLead = {
  id: number; reference: string; createdAt: string; kind: string; status: string;
  name: string; email: string; organization: string | null; message: string; assignedStaffId?: number | null;
};
type Note = { id: number; author: string | null; staffId: number | null; body: string; mentions: { id: number; name: string }[]; createdAt: string };

async function fetchLead(id: number): Promise<DetailLead | null | "failed" | "ended"> {
  try {
    const res = await fetch(`/api/v1/admin/leads?id=${id}&limit=1`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    if (!res.ok) return "failed";
    const j = (await res.json()) as { data?: { leads?: DetailLead[] } };
    return j.data?.leads?.[0] ?? null;
  } catch {
    return "failed";
  }
}
async function fetchNotes(id: number): Promise<Note[] | "failed" | "ended"> {
  try {
    const res = await fetch(`/api/v1/admin/leads/notes?leadId=${id}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    const j = (await res.json().catch(() => null)) as { data?: { notes?: Note[] } } | null;
    return res.ok && Array.isArray(j?.data?.notes) ? j.data.notes : "failed";
  } catch {
    return "failed";
  }
}

export function AdminLeadDetail({ id, t, locale, canNote, onBack, onSessionEnd, renderForms }: {
  id: number; t: AdminCopy; locale: AdminLocale; canNote: boolean; onBack: () => void; onSessionEnd: () => void;
  /** The status and assignee forms of the list, reused here. */
  renderForms: (lead: DetailLead, onChange: (patch: Partial<DetailLead>) => void) => ReactNode;
}) {
  const L = t.leads;
  const W = leadsWorkCopy[locale];
  const sc = shellCopy[locale];
  const ids = useId();
  const [lead, setLead] = useState<DetailLead | null | "failed" | "loading">("loading");
  const [notes, setNotes] = useState<Note[] | "failed" | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [tpl, setTpl] = useState(W.templates[0].id);
  const [copyNote, setCopyNote] = useState("");
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);

  const loadNotes = useCallback(async () => {
    const n = await fetchNotes(id);
    if (n === "ended") { ended.current(); return; }
    setNotes(n);
  }, [id]);
  useEffect(() => {
    let live = true;
    void fetchLead(id).then((r) => {
      if (!live) return;
      if (r === "ended") { ended.current(); return; }
      setLead(r);
    });
    void fetchNotes(id).then((n) => {
      if (!live) return;
      if (n === "ended") { ended.current(); return; }
      setNotes(n);
    });
    return () => { live = false; };
  }, [id]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!text.trim()) { setNote(W.noteEmpty); return; }
    setBusy(true);
    setNote(W.noteSaving);
    try {
      const res = await fetch("/api/v1/admin/leads/notes", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: id, body: text.trim() }),
      });
      if (res.status === 401) { ended.current(); return; }
      if (!res.ok) { setNote(W.noteFailed); return; }
      setText("");
      setNote(W.noteSaved);
      void loadNotes();
    } catch {
      setNote(W.noteFailed);
    } finally {
      setBusy(false);
    }
  };

  const crumbs = (current: string) => (
    <nav aria-label={sc.breadcrumbLabel} className="admin-breadcrumbs">
      <ol>
        <li><a href={sectionPath("leads")} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onBack(); }}>{sc.sections.leads.name}</a></li>
        <li aria-current="page"><bdi dir="ltr">{current}</bdi></li>
      </ol>
    </nav>
  );

  if (lead === "loading") return <section aria-labelledby="admin-page-title">{crumbs("…")}<p role="status">{W.loadingLead}</p></section>;
  if (lead === "failed" || lead === null) {
    return (
      <section aria-labelledby="admin-page-title">
        {crumbs("…")}
        <p role="alert">{lead === null ? W.notFound : L.failed}</p>
        <p><button type="button" className="admin-button secondary" onClick={onBack}>{W.back}</button></p>
      </section>
    );
  }

  const template = W.templates.find((x) => x.id === tpl) ?? W.templates[0];
  const reply = template.text({ name: lead.name, reference: lead.reference });
  const copy = async () => {
    try { await navigator.clipboard.writeText(reply); setCopyNote(W.copied); } catch { setCopyNote(W.copyFailed); }
  };

  return (
    <section className="admin-lead-detail" aria-labelledby="admin-page-title" data-lead={lead.id}>
      {crumbs(lead.reference)}
      <div className="admin-lead-head">
        <h2><bdi dir="ltr">{lead.reference}</bdi></h2>
        <StatusBadge tone={leadTone(lead.status)}>{L.statuses[lead.status as keyof typeof L.statuses] ?? lead.status}</StatusBadge>
        <span className="admin-tag">{L.kinds[lead.kind as keyof typeof L.kinds] ?? lead.kind}</span>
      </div>
      <dl className="admin-lead-facts">
        <dt>{L.received}</dt><dd><AdminTime iso={lead.createdAt} locale={locale} /></dd>
        <dt>{L.from}</dt><dd dir="auto">{lead.name}</dd>
        <dt>{L.email}</dt><dd dir="ltr">{lead.email}</dd>
        {lead.organization && <><dt>{L.organization}</dt><dd dir="auto">{lead.organization}</dd></>}
        <dt>{L.message}</dt><dd dir="auto" className="admin-lead-message">{lead.message}</dd>
      </dl>
      {renderForms(lead, (patch) => setLead((old) => (old && typeof old === "object" ? { ...old, ...patch } : old)))}

      <h2 id={`${ids}-notes`}>{W.notes}</h2>
      <p className="admin-hint">{W.notesIntro}</p>
      {notes === null ? <p role="status">{W.loadingLead}</p> : notes === "failed" ? <p role="alert">{W.notesFailed}</p> : notes.length === 0 ? <p>{W.noNotes}</p> : (
        <ol className="admin-notes" aria-labelledby={`${ids}-notes`}>
          {notes.map((n) => (
            <li key={n.id}>
              <p className="admin-hint"><AdminTime iso={n.createdAt} locale={locale} /> · {W.by(n.author ?? W.someone)}</p>
              <p dir="auto" className="admin-note-body">{n.body}</p>
              {n.mentions.length > 0 && <p className="admin-hint">{W.mentioned}: {n.mentions.map((m) => m.name).join(locale === "ar" ? "، " : ", ")}</p>}
            </li>
          ))}
        </ol>
      )}
      {canNote && (
        <form className="admin-form" onSubmit={(e) => void save(e)}>
          <div className="admin-field">
            <label htmlFor={`${ids}-note`}>{W.noteLabel}</label>
            <textarea id={`${ids}-note`} rows={3} maxLength={2000} dir="auto" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <p className="admin-actions"><button type="submit" className="admin-button" aria-disabled={busy}>{busy ? W.noteSaving : W.noteSave}</button></p>
          <p className="admin-status" role="status" aria-live="polite">{note}</p>
        </form>
      )}

      <h2>{W.replies}</h2>
      <p className="admin-hint">{W.repliesIntro}</p>
      <div className="admin-field">
        <label htmlFor={`${ids}-tpl`}>{W.template}</label>
        <select id={`${ids}-tpl`} value={tpl} onChange={(e) => { setTpl(e.target.value); setCopyNote(""); }}>
          {W.templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <pre className="admin-reply" dir="auto" aria-label={template.name}>{reply}</pre>
      <p className="admin-actions">
        <button type="button" className="admin-button secondary" onClick={() => void copy()}>{W.copy}</button>
        <span className="admin-lead-note" role="status" aria-live="polite">{copyNote}</span>
      </p>
      <p><button type="button" className="admin-button secondary" onClick={onBack}>{W.back}</button></p>
    </section>
  );
}
