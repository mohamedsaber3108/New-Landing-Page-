"use client";

// Invite form and one-time link box (O19-L14d). Rendered by AdminStaff only
// with staff:manage. POST /api/v1/admin/staff/invite. The link lives in this
// component's state only: it is shown once and gone on "hide" or unmount.
import { useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { formatUntil, inviteCopy } from "@/lib/admin/staff-invite-copy";
import { useAdminToast } from "./ui/admin-toast";

type Body = { email: string; displayName: string; role: string; reason: string };
type Sent =
  | { kind: "ok"; setupPath: string; expiresAt: string }
  | { kind: "ended" | "stepup" | "duplicate" | "invalid" | "failed" };

async function send(body: Body): Promise<Sent> {
  try {
    const res = await fetch("/api/v1/admin/staff/invite", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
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
    if (res.status === 409) return { kind: "duplicate" };
    if (res.status === 422) return { kind: "invalid" };
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export function AdminStaffInvite({
  t, locale, onStepUp, onSessionEnd, onCreated,
}: {
  t: AdminCopy; locale: AdminLocale; onStepUp: (retry: () => void) => void; onSessionEnd: () => void; onCreated: () => void;
}) {
  const C = inviteCopy[locale];
  const ids = useId();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState("lead_inbox_agent"); // least privilege first
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState<{ url: string; until: string } | null>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const toast = useAdminToast();

  async function run(body: Body, retried = false): Promise<void> {
    setSaving(true);
    const r = await send(body);
    setSaving(false);
    if (r.kind === "ended") { onSessionEnd(); return; }
    // A fresh code is needed: ask for it, then send the same invite again, once.
    if (r.kind === "stepup" && !retried) { onStepUp(() => void run(body, true)); return; }
    if (r.kind === "stepup" || r.kind === "failed") { setNote(C.failed); return; }
    if (r.kind === "duplicate") { setNote(C.duplicate); return; }
    if (r.kind === "invalid") { setNote(C.invalid); return; }
    if (r.kind !== "ok") return;
    setLink({ url: `${window.location.origin}${r.setupPath}`, until: r.expiresAt });
    setNote("");
    toast.success(C.created(body.displayName));
    setEmail(""); setDisplayName(""); setReason(""); setRole("lead_inbox_agent");
    onCreated();
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const body = { email: email.trim(), displayName: displayName.trim(), role, reason: reason.trim() };
    if (!body.email || !body.displayName || !body.reason) { setNote(C.invalid); return; }
    setNote("");
    void run(body);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link?.url ?? "");
      setNote("");
      toast.success(C.copied);
    } catch {
      linkRef.current?.select();
      setNote(C.copyFailed);
    }
  };

  return (
    <section className="admin-staff-invite" aria-labelledby={`${ids}-h`}>
      <h2 id={`${ids}-h`}>{C.heading}</h2>
      <p>{C.intro}</p>
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
      {link && (
        <div role="group" aria-labelledby={`${ids}-link-h`} className="admin-form">
          <h3 id={`${ids}-link-h`}>{C.linkHeading}</h3>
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
      <form className="admin-form" onSubmit={submit} noValidate>
        <div className="admin-field">
          <label htmlFor={`${ids}-email`}>{C.email}</label>
          <input id={`${ids}-email`} data-main-action="" name="email" type="email" dir="ltr" autoComplete="off" value={email} maxLength={254} required onChange={(e) => { setEmail(e.target.value); setNote(""); }} />
        </div>
        <div className="admin-field">
          <label htmlFor={`${ids}-name`}>{C.displayName}</label>
          <input id={`${ids}-name`} name="displayName" type="text" autoComplete="off" value={displayName} maxLength={100} required onChange={(e) => { setDisplayName(e.target.value); setNote(""); }} />
        </div>
        <div className="admin-field">
          <label htmlFor={`${ids}-role`}>{C.role}</label>
          <select id={`${ids}-role`} name="role" value={role} onChange={(e) => setRole(e.target.value)}>
            {Object.keys(t.roles).map((key) => (
              <option key={key} value={key}>{t.roles[key as keyof typeof t.roles]}</option>
            ))}
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor={`${ids}-why`}>{C.reason}</label>
          <p id={`${ids}-hint`} className="admin-hint">{C.reasonHint}</p>
          <input id={`${ids}-why`} name="reason" type="text" value={reason} maxLength={200} aria-describedby={`${ids}-hint`} required onChange={(e) => { setReason(e.target.value); setNote(""); }} />
        </div>
        <button type="submit" className="admin-button" disabled={saving}>{saving ? C.saving : C.submit}</button>
      </form>
    </section>
  );
}
