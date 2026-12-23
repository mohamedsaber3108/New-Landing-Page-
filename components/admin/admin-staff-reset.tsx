"use client";

// P6.7: reset the MFA or the passphrase of a set-up account (staff:manage, step-up, reason).
// POST /api/v1/admin/staff/reset. A passphrase reset shows a one-time set-up link, held in this
// component's state only: shown once, gone on "Hide" or unmount.
import { useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { ReasonConfirm } from "./admin-reason-confirm";
import { staffResetCopy as COPY } from "@/lib/admin/staff-invite-copy";

type Mode = "mfa" | "passphrase";
type Sent = { kind: "ok"; setupPath?: string; expiresAt?: string } | { kind: "ended" | "stepup" | "refused" | "failed" };


async function send(id: number, mode: Mode, reason: string): Promise<Sent> {
  try {
    const res = await fetch("/api/v1/admin/staff/reset", {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, mode, reason }),
    });
    if (res.ok) {
      const j = (await res.json().catch(() => null)) as { data?: { setupPath?: string; expiresAt?: string } } | null;
      return { kind: "ok", setupPath: j?.data?.setupPath, expiresAt: j?.data?.expiresAt };
    }
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 403) {
      const e = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return { kind: e?.error?.code === "step_up_required" ? "stepup" : "failed" };
    }
    return { kind: res.status === 409 || res.status === 422 ? "refused" : "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export function AdminStaffReset({ locale, id, name, onStepUp, onSessionEnd, onDone }: {
  locale: AdminLocale; id: number; name: string; onStepUp: (retry: () => void) => void; onSessionEnd: () => void; onDone: () => void;
}) {
  const C = COPY[locale];
  const [ask, setAsk] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState<string | null>(null);

  async function go(mode: Mode, why: string, retried = false): Promise<void> {
    setBusy(true);
    const r = await send(id, mode, why);
    setBusy(false);
    if (r.kind === "ended") { onSessionEnd(); return; }
    if (r.kind === "stepup" && !retried) { onStepUp(() => void go(mode, why, true)); return; }
    if (r.kind !== "ok") { setNote(r.kind === "refused" ? C.refused : C.failed); return; }
    setAsk(null);
    setNote(mode === "mfa" ? C.doneMfa(name) : C.donePass(name));
    if (r.setupPath) setLink(new URL(r.setupPath, window.location.origin).toString());
    onDone();
  }

  return (
    <div className="admin-staff-reset">
      {!ask && (
        <p className="admin-actions">
          <button type="button" className="admin-button secondary" onClick={() => { setAsk("mfa"); setNote(""); }}>{C.mfa}<span className="sr-only">: {name}</span></button>
          <button type="button" className="admin-button secondary" onClick={() => { setAsk("passphrase"); setNote(""); }}>{C.passphrase}<span className="sr-only">: {name}</span></button>
        </p>
      )}
      {ask && (
        <ReasonConfirm
          locale={locale} saving={busy} confirmLabel={C.confirm} savingLabel={C.saving} cancelLabel={C.cancel}
          title={ask === "mfa" ? C.confirmMfa(name) : C.confirmPass(name)}
          preview={[[C.person, name], [C.change, ask === "mfa" ? C.mfaChange : C.passChange]]}
          onConfirm={(why) => void go(ask, why)}
          onCancel={() => setAsk(null)}
        />
      )}
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
      {link && (
        <p>
          <bdi dir="ltr" className="admin-uri">{link}</bdi>{" "}
          <button type="button" className="admin-button secondary" onClick={() => setLink(null)}>{C.hide}</button>
        </p>
      )}
    </div>
  );
}
