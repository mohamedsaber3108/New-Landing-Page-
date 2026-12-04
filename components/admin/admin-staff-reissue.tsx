"use client";

// "New set-up link" on a pending staff row (O19-L14e). Rendered by AdminStaff only
// with staff:manage. POST /api/v1/admin/staff/invite/reissue. The link lives in
// this component's state only: shown once, gone on "hide" or unmount.
import { useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { formatUntil, inviteCopy, reissueCopy } from "@/lib/admin/staff-invite-copy";

type Sent = { kind: "ok"; setupPath: string; expiresAt: string } | { kind: "ended" | "stepup" | "refused" | "failed" };

async function send(id: number, reason: string): Promise<Sent> {
  try {
    const res = await fetch("/api/v1/admin/staff/invite/reissue", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reason }),
    });
    if (res.ok) {
      const json = (await res.json().catch(() => null)) as { data?: { setupPath?: string; expiresAt?: string } } | null;
      const d = json?.data;
      return d?.setupPath && d.expiresAt ? { kind: "ok", setupPath: d.setupPath, expiresAt: d.expiresAt } : { kind: "failed" };
    }
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 403) {
      const err = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return { kind: err?.error?.code === "step_up_required" ? "stepup" : "failed" };
    }
    if (res.status === 404 || res.status === 409) return { kind: "refused" };
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export function AdminStaffReissue({
  t, locale, id, name, onStepUp, onSessionEnd, onDone,
}: {
  t: AdminCopy; locale: AdminLocale; id: number; name: string;
  onStepUp: (retry: () => void) => void; onSessionEnd: () => void; onDone: () => void;
}) {
  const C = inviteCopy[locale];
  const R = reissueCopy[locale];
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState<{ url: string; until: string } | null>(null);
  const linkRef = useRef<HTMLInputElement>(null);

  async function run(why: string, retried = false): Promise<void> {
    setSaving(true);
    const r = await send(id, why);
    setSaving(false);
    if (r.kind === "ended") { onSessionEnd(); return; }
    // A fresh code is needed: ask for it, then send the same request again, once.
    if (r.kind === "stepup" && !retried) { onStepUp(() => void run(why, true)); return; }
    if (r.kind === "stepup" || r.kind === "failed") { setNote(R.failed); return; }
    if (r.kind === "refused") { setNote(R.refused); onDone(); return; }
    if (r.kind !== "ok") return;
    setLink({ url: `${window.location.origin}${r.setupPath}`, until: r.expiresAt });
    setNote(R.done(name));
    setOpen(false);
    setReason("");
    onDone();
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const why = reason.trim();
    if (!why) { setNote(R.needReason); return; }
    setNote("");
    void run(why);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link?.url ?? "");
      setNote(C.copied);
    } catch {
      linkRef.current?.select();
      setNote(C.copyFailed);
    }
  };

  return (
    <div className="admin-staff-reissue" data-reissue={id}>
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
      {link && (
        <div role="group" aria-labelledby={`${ids}-link-h`} className="admin-form">
          <h4 id={`${ids}-link-h`}>{C.linkHeading}</h4>
          <p className="admin-error" role="alert">{C.linkWarning}</p>
          <div className="admin-field">
            <label htmlFor={`${ids}-link`}>{C.linkLabel}</label>
            <input id={`${ids}-link`} ref={linkRef} type="text" readOnly dir="ltr" value={link.url} onFocus={(e) => e.currentTarget.select()} />
          </div>
          <p className="admin-hint">{C.valid(formatUntil(link.until, locale))}</p>
          <div className="admin-actions">
            <button type="button" className="admin-button" onClick={copy}>{C.copy}</button>
            <button type="button" className="admin-link-button" onClick={() => { setLink(null); setNote(""); }}>{C.hide}</button>
          </div>
        </div>
      )}
      {!open && (
        <button type="button" className="admin-button secondary" disabled={saving} onClick={() => { setOpen(true); setReason(""); setNote(""); }}>
          {R.button}
          <span className="sr-only">: {name}</span>
        </button>
      )}
      {open && (
        <form className="admin-form" onSubmit={submit} noValidate>
          <p>{R.confirm(name)}</p>
          <div className="admin-field">
            <label htmlFor={`${ids}-why`}>{C.reason}</label>
            <p id={`${ids}-hint`} className="admin-hint">{C.reasonHint}</p>
            <input id={`${ids}-why`} name="reason" type="text" value={reason} maxLength={200} aria-describedby={`${ids}-hint`} required autoFocus onChange={(e) => { setReason(e.target.value); setNote(""); }} />
          </div>
          <div className="admin-actions">
            <button type="submit" className="admin-button" disabled={saving}>{saving ? C.saving : t.staff.confirm}</button>
            <button type="button" className="admin-link-button" disabled={saving} onClick={() => { setOpen(false); setReason(""); setNote(""); }}>{t.staff.cancel}</button>
          </div>
        </form>
      )}
    </div>
  );
}
