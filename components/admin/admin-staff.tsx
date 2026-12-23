"use client";

// Admin Staff screen (O19-L14). Lists GET /api/v1/admin/staff (staff:view).
// With staff:manage each row has Disable / Restore: a reason and a confirm step,
// then PATCH /api/v1/admin/staff. Server text is never shown, only our own copy.
import { AdminStaffReset } from "./admin-staff-reset";
import { AdminTime } from "./ui/admin-time";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { ListStatus } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { guardCopy } from "@/lib/admin/guard-copy";
import { AdminStaffInvite } from "./admin-staff-invite";
import { AdminStaffReissue } from "./admin-staff-reissue";
import { useAdminToast } from "./ui/admin-toast";

export type StaffRow = {
  id: number; displayName: string; email: string; role: string; mfaEnabled: boolean;
  status: string; lockedUntil: string | null; createdAt: string; lastSignInAt: string | null;
};
type Res = { kind: "ok"; rows: StaffRow[] } | { kind: "failed" } | { kind: "ended" };
type Change = "disable" | "restore" | "set_role";
type Sent = "ok" | "ended" | "stepup" | "refused" | "failed";

async function load(): Promise<Res> {
  try {
    const res = await fetch("/api/v1/admin/staff", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { staff?: StaffRow[] } };
    if (!Array.isArray(json.data?.staff)) return { kind: "failed" };
    return { kind: "ok", rows: json.data.staff };
  } catch {
    return { kind: "failed" };
  }
}

async function send(id: number, action: Change, reason: string, role: string): Promise<Sent> {
  try {
    const res = await fetch("/api/v1/admin/staff", {
      method: "PATCH",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action === "set_role" ? { id, action, reason, role } : { id, action, reason }),
    });
    if (res.ok) return "ok";
    if (res.status === 401) return "ended";
    if (res.status === 403) {
      // Only the step-up refusal asks for a fresh code; any other 403 is a plain failure.
      const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return body?.error?.code === "step_up_required" ? "stepup" : "failed";
    }
    if (res.status === 409) return "refused";
    return "failed";
  } catch {
    return "failed";
  }
}

export function AdminStaff({
  t, locale, canManage, onStepUp, onSessionEnd,
}: { t: AdminCopy; locale: AdminLocale; canManage: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void }) {
  const S = t.staff;
  const ids = useId();
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updated, setUpdated] = useState<number | undefined>();
  const [pending, setPending] = useState<{ id: number; action: Change } | null>(null);
  const [role, setRole] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const toast = useAdminToast();
  const ended = useRef(onSessionEnd);
  const stepUp = useRef(onStepUp);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  useEffect(() => { stepUp.current = onStepUp; }, [onStepUp]);
  const apply = useCallback((r: Res) => {
    setBusy(false);
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "failed") { setFailed(true); return; }
    setFailed(false);
    setUpdated(Date.now());
    setRows(r.rows);
  }, []);

  useEffect(() => {
    let live = true;
    void load().then((r) => { if (live) apply(r); });
    return () => { live = false; };
  }, [apply]);

  const retry = () => {
    if (busy) return;
    setBusy(true);
    void load().then(apply);
  };

  async function run(who: { id: number; name: string }, action: Change, why: string, newRole: string, retried = false): Promise<void> {
    setSaving(true);
    const r = await send(who.id, action, why, newRole);
    setSaving(false);
    if (r === "ended") { ended.current(); return; }
    // A fresh code is needed: ask for it, then send the same change again.
    // At most one retry, so a step-up that keeps failing cannot loop.
    if (r === "stepup" && !retried) { stepUp.current(() => void run(who, action, why, newRole, true)); return; }
    if (r === "stepup") { setNote(S.saveFailed); return; }
    if (r === "refused") { setNote(action === "set_role" ? S.refusedRole : S.refused); return; }
    if (r === "failed") { setNote(S.saveFailed); return; }
    setPending(null);
    setNote("");
    toast.success(
      action === "set_role"
        ? S.doneRole(who.name, t.roles[newRole as keyof typeof t.roles] ?? newRole)
        : action === "disable" ? S.doneDisabled(who.name) : S.doneRestored(who.name),
    );
    void load().then(apply);
  }

  const G = guardCopy[locale];
  const roleName = (key: string) => t.roles[key as keyof typeof t.roles] ?? key;
  // LM-ADM-13: what the confirm step shows before the reason is typed.
  const previewOf = (row: StaffRow, action: Change): Array<[string, string]> => [
    [G.person, row.displayName],
    action === "set_role"
      ? [G.role, G.change(roleName(row.role), roleName(role))]
      : [G.status, action === "disable" ? G.change(S.active, S.disabled) : G.change(S.disabled, S.active)],
  ];

  const submit = (row: StaffRow, why: string) => {
    if (!pending || saving) return;
    if (pending.action === "set_role" && role === row.role) { setNote(S.sameRole); return; }
    setNote("");
    void run({ id: row.id, name: row.displayName }, pending.action, why, role);
  };

  return (
    <section className="admin-staff" aria-labelledby="admin-page-title" aria-busy={busy}>
      <p>{S.intro}</p>
      <ListStatus t={t} locale={locale} busy={busy} failed={failed} rows={rows.length} loading={S.loading} failedText={S.failed} empty={S.empty} count={S.count(rows.length)} onRetry={retry} updatedAt={updated} note={note} />
      {canManage && (
        <AdminStaffInvite t={t} locale={locale} onStepUp={onStepUp} onSessionEnd={onSessionEnd} onCreated={() => void load().then(apply)} />
      )}
      {rows.length > 0 && (
        // role=list kept: Safari/VoiceOver drops list semantics when list-style is none.
        <ul className="admin-audit-list" role="list">
          {rows.map((row) => {
            const action: Change = row.status === "disabled" ? "restore" : "disable";
            const open = pending?.id === row.id;
            return (
              <li key={row.id} className="admin-audit-row" data-staff={row.id}>
                <div className="admin-lead-head">
                  <h2>{row.displayName}</h2>
                  <span className="admin-tag">{t.roles[row.role as keyof typeof t.roles] ?? row.role}</span>
                </div>
                <dl className="admin-lead-facts">
                  <dt>{S.email}</dt>
                  <dd><bdi dir="ltr">{row.email}</bdi></dd>
                  <dt>{S.mfa}</dt>
                  <dd>{row.mfaEnabled ? S.mfaOn : S.mfaOff}</dd>
                  <dt>{S.state}</dt>
                  <dd>{row.status === "disabled" ? S.disabled : row.status === "pending" ? S.pending : S.active}</dd>
                  <dt>{S.lockedUntil}</dt>
                  <dd>{row.lockedUntil ? <bdi dir="ltr">{row.lockedUntil}</bdi> : S.notLocked}</dd>
                  <dt>{S.created}</dt>
                  <dd><AdminTime iso={row.createdAt} locale={locale} /></dd>
                  <dt>{S.lastSignIn}</dt>
                  <dd>{row.lastSignInAt ? <AdminTime iso={row.lastSignInAt} locale={locale} /> : S.never}</dd>
                </dl>
                {canManage && !open && (
                  <button
                    type="button"
                    className="admin-button secondary"
                    data-staff-opener={`${row.id}:${action}`}
                    onClick={() => { setPending({ id: row.id, action }); setNote(""); }}
                    disabled={saving}
                  >
                    {action === "disable" ? S.disable : S.restore}
                    <span className="sr-only">: {row.displayName}</span>
                  </button>
                )}
                {canManage && !open && (
                  <button
                    type="button"
                    className="admin-button secondary"
                    data-staff-opener={`${row.id}:set_role`}
                    onClick={() => { setPending({ id: row.id, action: "set_role" }); setRole(row.role); setNote(""); }}
                    disabled={saving}
                  >
                    {S.changeRole}
                    <span className="sr-only">: {row.displayName}</span>
                  </button>
                )}
                {canManage && row.status === "active" && !open && (
                  <AdminStaffReset locale={locale} id={row.id} name={row.displayName} onStepUp={onStepUp} onSessionEnd={onSessionEnd} onDone={() => void load().then(apply)} />
                )}
                {canManage && row.status === "pending" && (
                  <AdminStaffReissue
                    t={t} locale={locale} id={row.id} name={row.displayName}
                    onStepUp={onStepUp} onSessionEnd={onSessionEnd} onDone={() => void load().then(apply)}
                  />
                )}
                {canManage && open && pending && (
                  <ReasonConfirm
                    locale={locale} saving={saving} confirmLabel={S.confirm} savingLabel={S.saving} cancelLabel={S.cancel}
                    preview={previewOf(row, pending.action)}
                    title={pending.action === "set_role"
                      ? S.confirmRole(row.displayName, t.roles[row.role as keyof typeof t.roles] ?? row.role, t.roles[role as keyof typeof t.roles] ?? role)
                      : pending.action === "disable" ? S.confirmDisable(row.displayName) : S.confirmRestore(row.displayName)}
                    onConfirm={(why) => submit(row, why)}
                    onCancel={() => { const key = `${row.id}:${pending.action}`; setPending(null); setNote(""); /* R20 (PR 70 low): focus back on the button that opened it (it is shown again after the confirm closes) */ window.setTimeout(() => document.querySelector<HTMLElement>(`[data-staff-opener="${key}"]`)?.focus(), 0); }}
                  >
                    {pending.action === "set_role" && (
                      <div className="admin-field">
                        <label htmlFor={`${ids}-role-${row.id}`}>{S.roleLabel}</label>
                        <select id={`${ids}-role-${row.id}`} name="role" value={role} onChange={(e) => { setRole(e.target.value); setNote(""); }}>
                          {Object.keys(t.roles).map((key) => (
                            <option key={key} value={key}>{t.roles[key as keyof typeof t.roles]}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </ReasonConfirm>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="admin-hint">{S.readOnly}</p>
    </section>
  );
}
