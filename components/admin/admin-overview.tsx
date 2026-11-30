"use client";

// Admin Overview cards (LND-ADM-07, order 019 s.11). Numbers come from
// GET /api/v1/admin/overview (real D1 counts at request time). The server
// returns only the cards this role may see. A card that could not be read
// says so in words; it is never shown as 0.
import { useCallback, useEffect, useState } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import type { OverviewCard } from "@/lib/api/admin-overview";

type State =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; cards: OverviewCard[]; asOf: string };

async function load(): Promise<State> {
  try {
    const res = await fetch("/api/v1/admin/overview", { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return { kind: "failed" };
    const json = (await res.json()) as { data?: { cards?: OverviewCard[]; asOf?: string } };
    if (!json.data?.cards || !json.data.asOf) return { kind: "failed" };
    return { kind: "ready", cards: json.data.cards, asOf: json.data.asOf };
  } catch {
    return { kind: "failed" };
  }
}

function utc(iso: string, locale: AdminLocale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(d) + " UTC";
}

export function AdminOverview({ t, locale }: { t: AdminCopy; locale: AdminLocale }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const refresh = useCallback(() => {
    setState({ kind: "loading" });
    void load().then(setState);
  }, []);
  useEffect(() => {
    let live = true;
    void load().then((s) => { if (live) setState(s); });
    return () => { live = false; };
  }, []);

  const o = t.overview;
  return (
    <section className="admin-overview" aria-labelledby="admin-overview-heading" aria-busy={state.kind === "loading"}>
      <h2 id="admin-overview-heading">{o.heading}</h2>
      {state.kind === "loading" && <p role="status">{o.loading}</p>}
      {state.kind === "failed" && (
        <p role="alert" className="admin-overview-failed">
          {o.failed} <button type="button" className="admin-button secondary" onClick={refresh}>{o.retry}</button>
        </p>
      )}
      {state.kind === "ready" && state.cards.length === 0 && <p>{o.none}</p>}
      {state.kind === "ready" && state.cards.length > 0 && (
        <>
          <ul className="admin-cards" role="list">
            {state.cards.map((card) => {
              const c = o.cards[card.id];
              let value: string;
              if (!card.ok) value = o.unavailable;
              else if (card.id === "last_audit") value = typeof card.value === "string" ? utc(card.value, locale) : o.noAudit;
              else value = String(card.value);
              return (
                <li key={card.id} className={"admin-card" + (card.ok ? "" : " is-error")} data-card={card.id}>
                  <h3>{c.title}</h3>
                  <p className="admin-card-value" dir="auto">{value}</p>
                  <p className="admin-card-definition">{c.definition}</p>
                </li>
              );
            })}
          </ul>
          <p className="admin-overview-asof">
            {o.asOf}: <time dateTime={state.asOf}>{utc(state.asOf, locale)}</time>{" "}
            <button type="button" className="admin-button secondary" onClick={refresh}>{o.retry}</button>
          </p>
        </>
      )}
    </section>
  );
}
