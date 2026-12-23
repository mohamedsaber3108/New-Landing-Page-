"use client";

// LM-ADM-13: shared confirm step for sensitive admin actions. It shows a short
// preview (what will change), then a required reason (5 to 200 characters,
// trimmed). Confirm stays disabled until the reason is valid. Focus moves to the
// reason box on open; Escape cancels (not while saving).
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { guardCopy } from "@/lib/admin/guard-copy";
import { REASON_MAX, cleanReason, reasonOk } from "@/lib/admin/reason";
import { AdminButton } from "./ui/admin-button";

export function ReasonConfirm({
  locale, title, preview, saving, confirmLabel, savingLabel, cancelLabel, onConfirm, onCancel, children,
}: {
  locale: AdminLocale; title: ReactNode; preview: Array<[string, string]>; saving: boolean;
  confirmLabel: string; savingLabel: string; cancelLabel: string;
  onConfirm: (reason: string) => void; onCancel: () => void; children?: ReactNode;
}) {
  const G = guardCopy[locale];
  const id = useId();
  const box = useRef<HTMLInputElement>(null);
  const [reason, setReason] = useState("");
  useEffect(() => { box.current?.focus(); }, []);
  const valid = reasonOk(reason);
  return (
    <form
      className="admin-form" role="group" aria-labelledby={`${id}-t`} noValidate data-reason-confirm=""
      onSubmit={(e) => { e.preventDefault(); if (valid && !saving) onConfirm(cleanReason(reason)); }}
      onKeyDown={(e) => { if (e.key === "Escape" && !saving) { e.preventDefault(); onCancel(); } }}
    >
      <p id={`${id}-t`}>{title}</p>
      <h3>{G.previewHeading}</h3>
      <dl className="admin-lead-facts">
        {preview.map(([k, v]) => (
          <Fragment key={k}><dt>{k}</dt><dd dir="auto">{v}</dd></Fragment>
        ))}
      </dl>
      {children}
      <div className="admin-field">
        <label htmlFor={`${id}-r`}>{G.reasonLabel}</label>
        <p id={`${id}-h`} className="admin-hint">{G.reasonHint}</p>
        <input
          id={`${id}-r`} name="reason" type="text" ref={box} value={reason} maxLength={REASON_MAX} required
          aria-describedby={`${id}-h ${id}-c`} onChange={(e) => setReason(e.target.value)}
        />
        <p id={`${id}-c`} className="admin-hint">{G.count(cleanReason(reason).length)}</p>
      </div>
      <div className="admin-actions">
        <AdminButton type="submit" disabled={!valid || saving}>{saving ? savingLabel : confirmLabel}</AdminButton>
        <AdminButton variant="link" disabled={saving} onClick={onCancel}>{cancelLabel}</AdminButton>
      </div>
    </form>
  );
}
