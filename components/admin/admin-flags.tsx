"use client";

// R14a: site switches card (Super Admin: flags:view to see, flags:manage to change).
// Reads GET /api/v1/admin/flags; a change goes through PATCH with a reason and a
// fresh MFA check (step-up), and is written to the audit log first. The public
// site reads the values from GET /api/v1/flags (cached 60 s).
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { flagsCopy } from "@/lib/admin/screens-copy";
import { FLAGS, type FlagKey } from "@/lib/flags";
import { AdminState } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { useAdminToast } from "./ui/admin-toast";
import { contentCopy } from "@/lib/admin/content-copy";
import { AdminContentEditor } from "./admin-content-editor";

type Flag = { key: FlagKey; enabled: boolean; stored: boolean; updatedBy: string | null; updatedAt: string | null };


async function fetchFlags(): Promise<Flag[] | "failed" | "ended"> {
  try {
    const res = await fetch("/api/v1/admin/flags", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    const j = (await res.json().catch(() => null)) as { data?: { flags?: Flag[] } } | null;
    return res.ok && Array.isArray(j?.data?.flags) ? j.data.flags : "failed";
  } catch {
    return "failed";
  }
}

export function AdminFlags({ t, locale, canManage, canEditMessages = false, canPublishMessages = false, onStepUp, onSessionEnd }: {
  t: AdminCopy; locale: AdminLocale; canManage: boolean; canEditMessages?: boolean; canPublishMessages?: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void;
}) {
  const C = flagsCopy[locale];
  const K = contentCopy[locale];
  const ids = useId();
  const [flags, setFlags] = useState<Flag[] | null | "failed">(null);
  const [ask, setAsk] = useState<Flag | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const toast = useAdminToast();
  const ended = useRef(onSessionEnd);
  const stepUp = useRef(onStepUp);
  useEffect(() => { ended.current = onSessionEnd; stepUp.current = onStepUp; }, [onSessionEnd, onStepUp]);

  const take = useCallback((r: Flag[] | "failed" | "ended") => {
    if (r === "ended") { ended.current(); return; }
    setFlags(r);
  }, []);
  const load = useCallback(() => { void fetchFlags().then(take); }, [take]);
  useEffect(() => {
    let live = true;
    void fetchFlags().then((r) => { if (live) take(r); });
    return () => { live = false; };
  }, [take]);

  async function change(flag: Flag, why: string, retried = false): Promise<void> {
    setSaving(true);
    const next = !flag.enabled;
    let res: Response | null = null;
    try {
      res = await fetch("/api/v1/admin/flags", {
        method: "PATCH", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: flag.key, enabled: next, reason: why }),
      });
    } catch { /* res stays null */ }
    setSaving(false);
    if (res?.status === 401) { ended.current(); return; }
    if (res?.status === 403) {
      const j = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      if (j?.error?.code === "step_up_required" && !retried) { stepUp.current(() => void change(flag, why, true)); return; }
      setNote(C.failedChange); return;
    }
    if (res && (res.status === 400 || res.status === 422)) { setNote(C.refused); return; }
    if (!res || !res.ok) { setNote(C.failedChange); return; }
    setAsk(null);
    setNote("");
    const name = FLAGS[flag.key].label[locale];
    toast.success(C.done(name, next));
    void load();
  }

  return (
    <section className="admin-flags" aria-labelledby="admin-page-title">
      <p>{C.intro}</p>
      {flags === null && <AdminState kind="loading" t={t} locale={locale} message={C.loading} />}
      {flags === "failed" && <AdminState kind="error" t={t} locale={locale} message={C.failed} />}
      {Array.isArray(flags) && (
        <ul className="admin-audit-list">
          {flags.map((f) => {
            const name = FLAGS[f.key]?.label[locale] ?? f.key;
            return (
              <li key={f.key} className="admin-audit-row" data-flag={f.key}>
                <div className="admin-lead-head">
                  <h3>{name}</h3>
                  <span className="admin-tag">{f.enabled ? C.on : C.off}</span>
                </div>
                <p className="admin-hint">{FLAGS[f.key]?.help[locale]}</p>
                <p className="admin-hint">{f.stored && f.updatedBy && f.updatedAt ? C.changedBy(f.updatedBy, f.updatedAt) : C.byDefault}</p>
                {canManage && ask?.key !== f.key && (
                  <button type="button" className="admin-button secondary" onClick={() => { setAsk(f); setNote(""); }} data-flag-toggle={f.key}>
                    {f.enabled ? C.turnOff : C.turnOn}<span className="sr-only">: {name}</span>
                  </button>
                )}
                {canManage && ask?.key === f.key && (
                  <ReasonConfirm
                    locale={locale} saving={saving} confirmLabel={f.enabled ? C.turnOff : C.turnOn} savingLabel={C.saving} cancelLabel={C.cancel}
                    title={C.confirm(name, !f.enabled)}
                    preview={[[C.what, name], [C.change, `${f.enabled ? C.on : C.off} → ${f.enabled ? C.off : C.on}`]]}
                    onConfirm={(why) => void change(f, why)}
                    onCancel={() => { setAsk(null); window.setTimeout(() => document.querySelector<HTMLElement>(`[data-flag-toggle="${f.key}"]`)?.focus(), 0); }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
      {(canEditMessages || canPublishMessages) && (
        <>
          <h2>{K.switchMessages}</h2>
          <p>{K.switchMessagesIntro}</p>
          {(["maintenance", "contact_off"] as const).map((k) => (
            <details key={k} className="admin-product-edit">
              <summary>{K.keys[k]}</summary>
              <AdminContentEditor contentKey={k} name={K.keys[k]} locale={locale} canEdit={canEditMessages} canPublish={canPublishMessages} onStepUp={onStepUp} onSessionEnd={onSessionEnd} />
            </details>
          ))}
        </>
      )}
    </section>
  );
}
