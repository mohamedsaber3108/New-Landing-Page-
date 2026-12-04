"use client";

// Admin Policies screen (O19-L11), read part. Lists GET /api/v1/admin/policies
// (permission policies:view): per policy and language, the built-in baseline
// and the current published release. Shows only what the API returns. With
// policies:publish each row also gets History, Preview and Publish (see
// admin-policy-publish.tsx). No edit or delete (policies:edit-draft comes later).
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { AdminPolicyPublish } from "./admin-policy-publish";
import { AdminState } from "./admin-state";

export type PolicyRow = {
  policyType: string; locale: string; baselineVersion: string; baselineApproval: string;
  publishedVersion: string | null; publishedEffectiveAt: string | null; versionCount: number;
};
type Res = { kind: "ok"; rows: PolicyRow[] } | { kind: "failed" } | { kind: "ended" };

async function load(): Promise<Res> {
  try {
    const res = await fetch("/api/v1/admin/policies", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { policies?: PolicyRow[] } };
    if (!Array.isArray(json.data?.policies)) return { kind: "failed" };
    return { kind: "ok", rows: json.data.policies };
  } catch {
    return { kind: "failed" };
  }
}

export function AdminPolicies({
  t, locale, canPublish = false, onStepUp = () => {}, onSessionEnd,
}: { t: AdminCopy; locale: AdminLocale; canPublish?: boolean; onStepUp?: (retry: () => void) => void; onSessionEnd: () => void }) {
  const P = t.policies;
  const ids = useId();
  const [rows, setRows] = useState<PolicyRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updated, setUpdated] = useState<number | undefined>();
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);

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

  return (
    <section className="admin-policies" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{P.heading}</h2>
      <p>{P.intro}</p>
      {busy ? <AdminState kind="loading" t={t} locale={locale} message={P.loading} />
        : failed ? <AdminState kind={rows.length > 0 ? "stale" : "error"} t={t} locale={locale} message={P.failed} onRetry={retry} updatedAt={updated} />
        : rows.length === 0 ? <AdminState kind="empty" t={t} locale={locale} message={P.empty} />
        : <p className="admin-status" role="status" aria-live="polite">{P.count(rows.length)}</p>}
      {rows.length > 0 && (
        // role=list kept: Safari/VoiceOver drops list semantics when list-style is none.
        <ul className="admin-audit-list" role="list">
          {rows.map((row) => (
            <li key={`${row.policyType}:${row.locale}`} className={"admin-audit-row" + (row.publishedVersion ? " result-success" : "")} data-policy={row.policyType} data-locale={row.locale}>
              <div className="admin-lead-head">
                <h3>{P.types[row.policyType as keyof typeof P.types] ?? row.policyType}</h3>
                <span className="admin-tag">{P.languages[row.locale as "en" | "ar"] ?? row.locale}</span>
              </div>
              <dl className="admin-lead-facts">
                <dt>{P.baseline}</dt>
                <dd><bdi dir="ltr">{row.baselineVersion}</bdi> ({P.approvals[row.baselineApproval as keyof typeof P.approvals] ?? row.baselineApproval})</dd>
                <dt>{P.published}</dt>
                <dd>{row.publishedVersion ? <bdi dir="ltr">{row.publishedVersion}</bdi> : P.notPublished}</dd>
                {row.publishedVersion && row.publishedEffectiveAt && <><dt>{P.effective}</dt><dd><bdi dir="ltr">{row.publishedEffectiveAt}</bdi></dd></>}
                <dt>{P.versions}</dt>
                <dd dir="ltr">{String(Number(row.versionCount))}</dd>
              </dl>
              {canPublish && (
                <AdminPolicyPublish t={t} locale={locale} row={row} onStepUp={onStepUp} onSessionEnd={onSessionEnd} onPublished={() => void load().then(apply)} />
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="admin-hint">{P.readOnly}</p>
    </section>
  );
}
