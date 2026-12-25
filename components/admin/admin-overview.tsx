"use client";

// Admin Overview cards (LND-ADM-07, order 019 s.11). Numbers come from
// GET /api/v1/admin/overview (real D1 counts at request time). The server
// returns only the cards this role may see. A card that could not be read
// says so in words; it is never shown as 0.
// review-032: the Refresh button stays in place while loading (focus is kept),
// a live region says when the numbers are updated, and a 401 ends the session.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AdminTime } from "./ui/admin-time";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import type { OverviewCard } from "@/lib/api/admin-overview";
import { AdminState, AdminZone } from "./admin-state";
import { contentCopy } from "@/lib/admin/content-copy";
import { AttentionBlocks } from "./admin-attention";
import type { Attention } from "@/lib/api/admin-attention";
import type { AdminSection } from "@/lib/admin/nav";

type Data = { cards: OverviewCard[]; asOf: string; extra: Pick<Attention, "attention" | "trends" | "mine" | "recent"> };
type Result = { kind: "ok"; data: Data } | { kind: "failed" } | { kind: "forbidden" } | { kind: "ended" };

async function load(): Promise<Result> {
  try {
    const res = await fetch("/api/v1/admin/overview", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return { kind: "ended" };
    if (res.status === 403) return { kind: "forbidden" };
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: Partial<Data> & Partial<Attention> };
    if (!json.data?.cards || !json.data.asOf) return { kind: "failed" };
    return { kind: "ok", data: { cards: json.data.cards, asOf: json.data.asOf, extra: { attention: json.data.attention ?? [], trends: json.data.trends ?? [], mine: json.data.mine ?? null, recent: json.data.recent ?? null } } };
  } catch {
    return { kind: "failed" };
  }
}


/** The card list. Props in, markup out, so a test can render it. An unreadable card shows words, never 0. */
export function OverviewCards({ cards, t, locale }: { cards: OverviewCard[]; t: AdminCopy; locale: AdminLocale }) {
  const o = t.overview;
  return (
    <ul className="admin-cards" role="list">
      {cards.map((card) => {
        const c = o.cards[card.id];
        let value: ReactNode;
        if (!card.ok) value = o.unavailable;
        else if (card.id === "last_audit") value = typeof card.value === "string" ? <AdminTime iso={card.value} locale={locale} /> : o.noAudit;
        else value = String(card.value);
        return (
          <li key={card.id} className={"admin-card" + (card.ok ? "" : " is-error")} data-card={card.id}>
            <h2>{c.title}</h2>
            <p className="admin-card-value" dir="auto">{value}</p>
            <p className="admin-card-definition">{c.definition}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminUsageCard({ locale }: { locale: AdminLocale }) {
  const C = contentCopy[locale];
  const [state, setState] = useState<"loading" | "failed" | { total: number; byEvent: Record<string, number> }>("loading");
  useEffect(() => { let live = true; void fetch("/api/v1/usage", { credentials: "same-origin", cache: "no-store" }).then(async (r) => { if (!r.ok) throw new Error(); const j = await r.json() as { data?: { rows?: { event: string; count: number }[] } }; const rows = j.data?.rows ?? []; const byEvent: Record<string, number> = {}; for (const x of rows) byEvent[x.event] = (byEvent[x.event] ?? 0) + x.count; if (live) setState({ total: Object.values(byEvent).reduce((a, b) => a + b, 0), byEvent }); }).catch(() => { if (live) setState("failed"); }); return () => { live = false; }; }, []);
  return <section className="admin-attention-block" data-block="usage" aria-labelledby="usage-h"><h2 id="usage-h">{C.usageTitle}</h2><p className="admin-card-definition">{C.usageIntro}</p>{state === "loading" ? <p role="status">{C.loading}</p> : state === "failed" ? <p role="alert">{C.usageFailed}</p> : state.total === 0 ? <p>{C.usageEmpty}</p> : <p className="admin-card-value">{C.usageTotal(state.total)}</p>}</section>;
}

export function AdminOverview({ t, locale, onSessionEnd, onOpen }: { t: AdminCopy; locale: AdminLocale; onSessionEnd: () => void; onOpen: (section: AdminSection, search: string) => void }) {
  const o = t.overview;
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState(true);
  const [said, setSaid] = useState("");
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);

  // PR 35 low: a late answer after the screen is gone does nothing (no state change, no late session end).
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const apply = useCallback((r: Result, announce: boolean) => {
    if (!alive.current) return;
    setBusy(false);
    if (r.kind === "ended") { ended.current(); return; }
    if (r.kind === "forbidden") { setForbidden(true); setFailed(true); setSaid(""); return; }
    if (r.kind === "failed") { setForbidden(false); setFailed(true); setSaid(""); return; }
    setForbidden(false);
    setFailed(false);
    setData(r.data);
    if (announce) setSaid(o.updated);
  }, [o.updated]);

  useEffect(() => {
    let live = true;
    void load().then((r) => { if (live) apply(r, false); });
    return () => { live = false; };
  }, [apply]);

  const refresh = () => {
    if (busy) return;
    setBusy(true);
    setSaid(data ? o.loading : "");
    void load().then((r) => apply(r, true));
  };

  return (
    <section className="admin-overview" aria-labelledby="admin-page-title" aria-busy={busy}>
      <AdminZone live={busy && !data ? <AdminState kind="loading" t={t} locale={locale} message={o.loading} />
        : data && data.cards.length === 0 ? <AdminState kind="empty" t={t} locale={locale} message={o.none} />
        : failed && data ? <AdminState kind="stale" t={t} locale={locale} message={o.failed} updatedAt={data.asOf} />
        : <p className="admin-status">{said}</p>}>
        {failed && !data && !busy && (forbidden ? <AdminState kind="forbidden" t={t} locale={locale} /> : <AdminState kind="error" t={t} locale={locale} message={o.failed} />)}
      </AdminZone>
      {data && <AttentionBlocks data={data.extra} locale={locale} onOpen={onOpen} actionLabel={(a) => t.audit.actions[a] ?? (t.permissions as Record<string, string>)[a] ?? a} />}
      {data && <AdminUsageCard locale={locale} />}
      {data && data.cards.length > 0 && <OverviewCards cards={data.cards} t={t} locale={locale} />}
      <p className="admin-overview-asof">
        {data && <>{o.asOf}: <AdminTime iso={data.asOf} locale={locale} />{" "}</>}
        <button type="button" className="admin-button secondary" onClick={refresh} aria-disabled={busy}>
          {failed ? o.retry : o.refresh}
        </button>
      </p>
    </section>
  );
}
