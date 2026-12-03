"use client";

// Admin System health screen (O19-L15), read only. Shows
// GET /api/v1/admin/health (permission health:view): what /api/v1/status
// reports, whether the database answers, outbox counts and the channel state.
// Real values only. No product links, no URLs, no secrets.
import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import type { AdminCopy } from "@/lib/admin/copy";

export type HealthData = {
  status: { overall: string; monitoringEnabled: boolean; incidents: number; components: { id: string; name: string; state: string; checkedAt: string | null }[] };
  database: boolean;
  outbox: Record<string, number | null>;
  channelState: string;
  asOf: string;
};
type Res = { kind: "ok"; data: HealthData } | { kind: "failed" } | { kind: "ended" };

async function load(): Promise<Res> {
  try {
    const res = await fetch("/api/v1/admin/health", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: HealthData };
    const d = json.data;
    if (!d || !d.status || !Array.isArray(d.status.components) || !d.outbox) return { kind: "failed" };
    return { kind: "ok", data: d };
  } catch {
    return { kind: "failed" };
  }
}

export function AdminHealth({ t, onSessionEnd }: { t: AdminCopy; onSessionEnd: () => void }) {
  const H = t.health;
  const ids = useId();
  const [data, setData] = useState<HealthData | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);

  const apply = useCallback((r: Res) => {
    setBusy(false);
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "failed") { setFailed(true); return; }
    setFailed(false);
    setData(r.data);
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
    <section className="admin-health" aria-labelledby={`${ids}-h`} aria-busy={busy}>
      <h2 id={`${ids}-h`}>{H.heading}</h2>
      <p>{H.intro}</p>
      <p className="admin-status" role="status" aria-live="polite">{busy ? H.loading : failed ? H.failed : ""}</p>
      {failed && (
        <p>
          <button type="button" className="admin-button secondary" onClick={retry} aria-disabled={busy}>{H.retry}</button>
        </p>
      )}
      {data && (
        <>
          <h3>{H.statusTitle}</h3>
          <dl className="admin-lead-facts">
            <dt>{H.overall}</dt>
            <dd>{H.states[data.status.overall] ?? data.status.overall}</dd>
            <dt>{H.monitoring}</dt>
            <dd>{data.status.monitoringEnabled ? H.on : H.off}</dd>
            <dt>{H.incidents}</dt>
            <dd dir="ltr">{String(Number(data.status.incidents))}</dd>
            <dt>{H.database}</dt>
            <dd>{data.database ? H.dbOk : H.dbDown}</dd>
          </dl>
          <h3>{H.components}</h3>
          <ul className="admin-audit-list" role="list">
            {data.status.components.map((c) => (
              <li key={c.id} className="admin-audit-row" data-component={c.id}>
                <div className="admin-lead-head">
                  <h4><bdi>{c.name}</bdi></h4>
                  <span className="admin-tag">{H.states[c.state] ?? c.state}</span>
                </div>
                <p className="admin-hint">{H.checked}: {c.checkedAt ? <bdi dir="ltr">{c.checkedAt}</bdi> : H.never}</p>
              </li>
            ))}
          </ul>
          <h3>{H.outbox}</h3>
          <dl className="admin-lead-facts">
            {Object.entries(t.outbox.statuses).map(([key, label]) => (
              <Fragment key={key}>
                <dt>{label}</dt>
                <dd dir="ltr">{data.outbox[key] == null ? H.unreadable : String(Number(data.outbox[key]))}</dd>
              </Fragment>
            ))}
            <dt>{H.channel}</dt>
            <dd>{H.channels[data.channelState as "webhook" | "invalid_webhook" | "none"] ?? data.channelState}</dd>
            <dt>{H.asOf}</dt>
            <dd><bdi dir="ltr">{data.asOf}</bdi></dd>
          </dl>
        </>
      )}
      <p className="admin-hint">{H.readOnly}</p>
    </section>
  );
}
