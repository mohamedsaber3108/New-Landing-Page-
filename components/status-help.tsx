"use client";
// LM-NF-21: /status fallback. The site has no live service monitoring, so it
// shows diagnosis steps and a support channel per platform and never an
// "operational" badge.
import { products } from "@/data/products";
import { siteCopy } from "@/lib/copy";
import { SITE_CONTACT } from "@/lib/site-contact";

type Locale = "en" | "ar";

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
        <h2 id="status-steps-h">{h.stepsHeading}</h2>
        <ol>
          {h.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <section className="status-support" aria-labelledby="status-support-h">
        <h2 id="status-support-h">{h.supportHeading}</h2>
        <p>{h.supportNote}</p>
        <div className="page-product-grid">
          {products.map((p) => {
            const name = ar ? p.arabicName : p.name;
            return (
              <article key={p.id}>
                <h3>{name}</h3>
                <p>
                  <a className="product-link" href={p.domain} target="_blank" rel="noreferrer">
                    {h.openLabel} {name}
                  </a>
                </p>
                <p>
                  <a href={statusSupportHref(h.emailSubject, name)}>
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
