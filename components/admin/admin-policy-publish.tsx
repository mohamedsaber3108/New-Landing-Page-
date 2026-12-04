"use client";

// O19-L11b: per policy and language, History, Preview and Publish.
// Uses only the existing API: GET ?type=&locale= (history, filtered here by
// language), GET ?type=&locale=&preview=builtin (the built-in text Publish makes live), and POST { policyType, locale,
// version, reason } for the built-in version (LM-ADM-13: preview + reason confirm).
import { useEffect, useId, useRef, useState } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import type { PolicyRow } from "./admin-policies";
import { AdminState, AdminZone } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { guardCopy } from "@/lib/admin/guard-copy";
import { useAdminToast } from "./ui/admin-toast";

type Hist = { id: number; locale: string; version: string; status: string; effectiveAt: string | null; publishedBy: string | null; createdAt: string };
type Doc = { version?: string; approval?: string; title?: string; scope?: string; sections?: { id?: string; heading?: string; body?: string[] }[] };
type Got<T> = { kind: "ok"; data: T } | { kind: "failed" } | { kind: "ended" };
type Sent = "ok" | "ended" | "stepup" | "refused" | "failed";
type Panel = "history" | "preview" | "publish" | null;

const BASE = "/api/v1/admin/policies";

async function read<T>(url: string, pick: (d: Record<string, unknown>) => T | null): Promise<Got<T>> {
  try {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: Record<string, unknown> };
    const data = pick(json.data ?? {});
    return data === null ? { kind: "failed" } : { kind: "ok", data };
  } catch {
    return { kind: "failed" };
  }
}

async function publish(policyType: string, locale: string, version: string, reason: string): Promise<Sent> {
  try {
    const res = await fetch(BASE, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ policyType, locale, version, reason }),
    });
    if (res.ok) return "ok";
    if (res.status === 401) return "ended";
    if (res.status === 403) {
      // Only the step-up refusal asks for a fresh code; any other 403 is a plain failure.
      const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return body?.error?.code === "step_up_required" ? "stepup" : "failed";
    }
    if (res.status === 400 || res.status === 409 || res.status === 422) return "refused";
    return "failed";
  } catch {
    return "failed";
  }
}

export function AdminPolicyPublish({
  t, locale, row, onStepUp, onSessionEnd, onPublished,
}: { t: AdminCopy; locale: AdminLocale; row: PolicyRow; onStepUp: (retry: () => void) => void; onSessionEnd: () => void; onPublished: () => void }) {
  const P = t.policies;
  const X = P.publish;
  const ids = useId();
  const [panel, setPanel] = useState<Panel>(null);
  const [hist, setHist] = useState<Got<Hist[]> | null>(null);
  const [doc, setDoc] = useState<Got<Doc | null> | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const toast = useAdminToast();
  const ended = useRef(onSessionEnd);
  const stepUp = useRef(onStepUp);
  // Focus goes back to a button that stays on the page (review r1 point 1).
  const historyBtn = useRef<HTMLButtonElement>(null);
  const publishBtn = useRef<HTMLButtonElement>(null);
  // Focus moves into the confirm when it opens: ReasonConfirm focuses its reason box (judges PR #63 low).
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  useEffect(() => { stepUp.current = onStepUp; }, [onStepUp]);

  const policy = P.types[row.policyType as keyof typeof P.types] ?? row.policyType;
  const lang = P.languages[row.locale as "en" | "ar"] ?? row.locale;
  const q = `${BASE}?type=${encodeURIComponent(row.policyType)}&locale=${encodeURIComponent(row.locale)}`;
  const live = row.publishedVersion === row.baselineVersion;

  const open = (next: Exclude<Panel, null>) => {
    if (panel === next) { setPanel(null); return; }
    setPanel(next);
    setNote("");
    if (next === "history") {
      setHist(null);
      void read<Hist[]>(q, (d) => (Array.isArray(d.history) ? (d.history as Hist[]).filter((h) => h.locale === row.locale) : null)).then((r) => {
        if (r.kind === "ended") ended.current(); else setHist(r);
      });
    }
    if (next === "preview") {
      setDoc(null);
      void read<Doc | null>(`${q}&preview=builtin`, (d) => ((d.policy as Doc | null | undefined) ?? null)).then((r) => {
        if (r.kind === "ended") ended.current(); else setDoc(r);
      });
    }
  };

  // At most one retry after a step-up code, so a failing step-up cannot loop.
  async function run(why: string, retried = false): Promise<void> {
    setSaving(true);
    const r = await publish(row.policyType, row.locale, row.baselineVersion, why);
    setSaving(false);
    if (r === "ended") { ended.current(); return; }
    if (r === "stepup" && !retried) { stepUp.current(() => void run(why, true)); return; }
    if (r === "stepup" || r === "failed") { setNote(X.failed); return; }
    if (r === "refused") { setNote(X.refused); return; }
    setPanel(null);
    setNote("");
    toast.success(X.done(policy, lang, row.baselineVersion));
    historyBtn.current?.focus();
    onPublished();
  }

  const who = <span className="sr-only">: {policy} ({lang})</span>;
  return (
    <div className="admin-policy-actions">
      <div className="admin-actions">
        <button ref={historyBtn} type="button" className="admin-button secondary" aria-expanded={panel === "history"} aria-controls={`${ids}-p`} onClick={() => open("history")}>{X.history}{who}</button>
        <button type="button" className="admin-button secondary" aria-expanded={panel === "preview"} aria-controls={`${ids}-p`} onClick={() => open("preview")}>{X.preview}{who}</button>
        {!live && (
          <button ref={publishBtn} type="button" className="admin-button" aria-expanded={panel === "publish"} aria-controls={`${ids}-p`} onClick={() => open("publish")} disabled={saving}>{X.publish}{who}</button>
        )}
      </div>
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
      <div id={`${ids}-p`}>
        {panel === "history" && (
          <div>
            <h4>{X.historyHeading}</h4>
            <AdminZone live={hist === null ? <AdminState kind="loading" t={t} locale={locale} message={X.loading} /> : hist.kind === "ok" && hist.data.length === 0 ? <AdminState kind="empty" t={t} locale={locale} message={X.historyEmpty} /> : null}>
              {hist !== null && hist.kind !== "ok" && <AdminState kind="error" t={t} locale={locale} message={X.historyFailed} />}
            </AdminZone>
            {hist !== null && hist.kind === "ok" && hist.data.length > 0 && (
              <ul className="admin-audit-list" role="list">
                {hist.data.map((h) => (
                  <li key={h.id} className="admin-audit-row">
                    <bdi dir="ltr">{h.version}</bdi> ({X.statuses[h.status] ?? h.status})
                    {h.effectiveAt && <> · {P.effective}: <bdi dir="ltr">{h.effectiveAt}</bdi></>}
                    {h.createdAt && <> · {X.saved}: <bdi dir="ltr">{h.createdAt}</bdi></>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {panel === "preview" && (
          <div>
            <h4>{X.previewHeading}</h4>
            <AdminZone live={doc === null ? <AdminState kind="loading" t={t} locale={locale} message={X.loading} /> : doc.kind === "ok" && !doc.data ? <AdminState kind="empty" t={t} locale={locale} message={X.previewNone} /> : null}>
              {doc !== null && doc.kind !== "ok" && <AdminState kind="error" t={t} locale={locale} message={X.previewFailed} />}
            </AdminZone>
            {doc !== null && doc.kind === "ok" && doc.data && (
              <>
                <p>{X.previewVersion}: <bdi dir="ltr">{doc.data.version ?? ""}</bdi></p>
                <p className="admin-hint">{X.previewBuiltIn(row.baselineVersion)}</p>
                <div role="region" tabIndex={0} aria-label={X.previewHeading} lang={row.locale} dir={row.locale === "ar" ? "rtl" : "ltr"}>
                  {doc.data.title && <h5>{doc.data.title}</h5>}
                  {doc.data.scope && <p>{doc.data.scope}</p>}
                  {(doc.data.sections ?? []).map((s, i) => (
                    <section key={s.id ?? i}>
                      {s.heading && <h6>{s.heading}</h6>}
                      {(s.body ?? []).map((para, j) => (typeof para === "string" ? <p key={j}>{para}</p> : null))}
                    </section>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        {panel === "publish" && !live && (
          <ReasonConfirm
            locale={locale} saving={saving} confirmLabel={X.confirmButton} savingLabel={X.saving} cancelLabel={X.cancel}
            title={X.confirm(policy, lang, row.baselineVersion)}
            preview={[
              [guardCopy[locale].policy, `${policy} (${lang})`],
              [guardCopy[locale].version, guardCopy[locale].change(row.publishedVersion ?? guardCopy[locale].none, row.baselineVersion)],
            ]}
            onConfirm={(why) => { setNote(""); void run(why); }}
            onCancel={() => { setPanel(null); setNote(""); publishBtn.current?.focus(); }}
          >
            {row.publishedVersion && row.publishedVersion !== row.baselineVersion && <p className="admin-error" role="note">{X.confirmReplaces(row.publishedVersion)}</p>}
            <p className="admin-hint">{X.confirmHint}</p>
          </ReasonConfirm>
        )}
      </div>
    </div>
  );
}
