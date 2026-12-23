"use client";

// P6.8: change your own passphrase (POST /api/v1/admin/auth/passphrase). Current passphrase required.
// The fields are cleared after every try; nothing is kept in storage.
import { useId, useState, type FormEvent } from "react";
import type { ShellCopy } from "@/lib/admin/shell-copy";
import { TextField } from "./ui/admin-form";

export function AdminAccountPassphrase({ copy, onSessionEnd }: { copy: ShellCopy["account"]; onSessionEnd: () => void }) {
  const ids = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote(copy.passSaving);
    let said: string = copy.passFailed;
    try {
      const res = await fetch("/api/v1/admin/auth/passphrase", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current, next }),
      });
      if (res.status === 401) { onSessionEnd(); return; }
      if (res.ok) said = copy.passDone;
      else if (res.status === 422) {
        const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        said = /current passphrase/i.test(j?.error?.message ?? "") ? copy.passWrong : copy.passWeak;
      }
    } catch {
      said = copy.passFailed;
    } finally {
      setBusy(false);
      setCurrent("");
      setNext("");
    }
    setNote(said);
  };

  return (
    <form className="admin-form" onSubmit={(e) => void submit(e)} aria-labelledby={`${ids}-h`}>
      <h2 id={`${ids}-h`}>{copy.passTitle}</h2>
      <TextField id={`${ids}-cur`} data-main-action="" label={copy.passCurrent} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      <TextField id={`${ids}-new`} label={copy.passNew} hint={copy.passHint} type="password" autoComplete="new-password" minLength={14} value={next} onChange={(e) => setNext(e.target.value)} required />
      <p className="admin-actions"><button type="submit" className="admin-button" aria-disabled={busy}>{busy ? copy.passSaving : copy.passSave}</button></p>
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
    </form>
  );
}
