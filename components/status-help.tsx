"use client";
// LM-NF-21: /status fallback. The site has no live service monitoring, so it
// shows diagnosis steps and a support channel per platform and never an
// "operational" badge.
import { products } from "@/data/products";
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

export function StatusHelp({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const h = siteCopy[locale].page.statusHelp;
  return (
    <>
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
