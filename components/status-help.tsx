"use client";
// /status: the live state of each product (from /api/v1/status), then diagnosis
// steps and a support channel per platform. A badge shows only after the check answers.
import { useEffect, useState } from "react";
import { products } from "@/data/products";
import { PRODUCT_PRICING } from "@/lib/marketing/prices";
import { siteCopy } from "@/lib/copy";
import { handoffUrl } from "@/lib/handoff";
import { SITE_CONTACT } from "@/lib/site-contact";

type Locale = "en" | "ar";

// Inline styles on purpose: app/globals.css is owned by another open PR.
const H2 = { fontSize: "1.5rem", lineHeight: 1.25, margin: "0 0 16px" } as const;
const LIST = { listStyle: "decimal", paddingInlineStart: "1.5rem", margin: 0, display: "grid", gap: "8px" } as const;

/** mailto link to support with the platform named in the subject. */
export function statusSupportHref(subjectPrefix: string, platform: string): string {
  return `mailto:${SITE_CONTACT.email}?subject=${encodeURIComponent(`${subjectPrefix} ${platform}`)}`;
}

type Live = Record<string, "operational" | "trouble">;

export function StatusHelp({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const h = siteCopy[locale].page.statusHelp;
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/status", { credentials: "omit" })
      .then((r) => (r.ok ? (r.json() as Promise<{ data?: { components?: { id: string; state: "operational" | "trouble" }[] } }>) : null))
      .then((j) => {
        if (!alive || !j?.data?.components) return;
        setLive(Object.fromEntries(j.data.components.map((c) => [c.id, c.state])));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return (
    <>
      <section className="status-live" aria-labelledby="status-live-h">
        <h2 id="status-live-h" style={H2}>{h.productsHeading}</h2>
        <ul className="status-live-list" role="list" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "8px" }}>
          {PRODUCT_PRICING.map((p) => {
            const state = live?.[p.id];
            return (
              <li key={p.id} data-product={p.id} data-state={state ?? "pending"} style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
                <strong>{p.name[locale]}</strong>
                {state && <span className="status-badge" role="status">{state === "operational" ? h.operational : h.trouble}</span>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="page-help status-steps" aria-labelledby="status-steps-h">
        <h2 id="status-steps-h" style={H2}>{h.stepsHeading}</h2>
        <ol style={LIST}>
          {h.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <section className="status-support" aria-labelledby="status-support-h" style={{ marginTop: "48px" }}>
        <h2 id="status-support-h" style={H2}>{h.supportHeading}</h2>
        <p style={{ margin: "0 0 24px", maxWidth: "70ch" }}>{h.supportNote}</p>
        <div className="page-product-grid">
          {products.map((p) => {
            const name = ar ? p.arabicName : p.name;
            return (
              <article key={p.id}>
                <h3>{name}</h3>
                <p>
                  <a className="product-link" href={handoffUrl(p.id, { lang: locale })} target="_blank" rel="noreferrer">
                    {h.openLabel} {name}
                  </a>
                </p>
                <p>
                  <a href={statusSupportHref(h.emailSubject, name)} style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>
                    {h.emailLabel} {name}
                  </a>
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
