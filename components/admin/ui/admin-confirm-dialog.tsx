"use client";

// A confirm step for a change that matters: what will happen, an optional reason (kept in the activity
// log), then Confirm. A change that needs a fresh authenticator code calls onStepUp from the caller
// (the caller already has the shared step-up dialog); this dialog only collects the reason.
import { useId, useState } from "react";
import { REASON_MAX, REASON_MIN, cleanReason, reasonOk } from "@/lib/admin/reason";
import type { AdminLocale } from "@/lib/admin/copy";
import { uiCopy } from "@/lib/admin/ui-copy";
import { AdminButton } from "./admin-button";
import { AdminDialog } from "./admin-dialog";
import { TextareaField } from "./admin-form";

export function ConfirmDialog({ open, locale, title, body, confirmLabel, danger, withReason = true, busy, onConfirm, onClose }: {
  open: boolean; locale: AdminLocale; title: string; body: string; confirmLabel?: string; danger?: boolean; withReason?: boolean; busy?: boolean;
  onConfirm: (reason: string) => void; onClose: () => void;
}) {
  const u = uiCopy[locale];
  const ids = useId();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const short = withReason && !reasonOk(reason);
  const submit = () => {
    if (short) { setTried(true); return; }
    onConfirm(cleanReason(reason));
  };
  return (
    <AdminDialog open={open} onClose={onClose} labelId={`${ids}-t`} describedById={`${ids}-b`}>
      <h2 id={`${ids}-t`}>{title}</h2>
      <p id={`${ids}-b`}>{body}</p>
      {withReason && (
        <TextareaField
          id={`${ids}-r`} label={u.reason} hint={u.reasonHint(REASON_MIN, REASON_MAX)} value={reason} rows={3} data-autofocus=""
          error={tried && short ? u.reasonShort : undefined} onChange={(e) => setReason(e.target.value)}
        />
      )}
      <div className="admin-actions">
        <AdminButton variant={danger ? "danger" : "primary"} disabled={busy} onClick={submit}>{confirmLabel ?? u.confirm}</AdminButton>
        <AdminButton variant="link" onClick={onClose}>{u.cancel}</AdminButton>
      </div>
    </AdminDialog>
  );
}
