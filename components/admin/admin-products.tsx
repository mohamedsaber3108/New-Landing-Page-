"use client";

// R14b: product registry, read-only (health:view). The same list the public
// GET /api/v1/products and the product cards use (data/products.ts): site,
// account need, pricing page and when those facts were last checked. A check
// older than REVIEW_DUE_DAYS is flagged. Changing a fact is a reviewed code change
// (no owner-confirmed facts may be invented here).
import { useId, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { productsCopy } from "@/lib/admin/screens-copy";
import { products } from "@/data/products";
import { reviewStatus } from "@/lib/product-review";
import { contentCopy } from "@/lib/admin/content-copy";
import { AdminContentEditor } from "./admin-content-editor";

export type ProductEdit = { canEdit: boolean; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void };


export function AdminProducts({ locale, edit }: { locale: AdminLocale; edit?: ProductEdit }) {
  const C = productsCopy[locale];
  const K = contentCopy[locale];
  const ids = useId();
  // One clock for the whole render; the screen is not live.
  const [now] = useState(() => Date.now());
  return (
    <section className="admin-products" aria-labelledby="admin-page-title">
      <p>{C.intro}</p>
      <ul className="admin-audit-list">
        {products.map((p) => {
          const r = reviewStatus(p.reviewedAt, now);
          return (
            <li key={p.id} className={"admin-audit-row" + (r.due ? " result-failed" : " result-success")} data-product={p.id} data-review-due={r.due}>
              <div className="admin-lead-head">
                <h3>{locale === "ar" ? p.arabicName : p.name}</h3>
                <span className="admin-tag">{r.ageDays === null ? C.bad : r.due ? C.due : C.ok}</span>
              </div>
              <dl className="admin-lead-facts">
                <dt>{C.site}</dt>
                <dd><bdi dir="ltr">{p.domain}</bdi></dd>
                <dt>{C.account}</dt>
                <dd>{C.accounts[p.account] ?? p.account}</dd>
                <dt>{C.pricing}</dt>
                <dd>{p.pricingUrl ? <bdi dir="ltr">{p.pricingUrl}</bdi> : C.none}</dd>
                <dt>{C.checked}</dt>
                <dd><bdi dir="ltr">{p.reviewedAt}</bdi>{r.ageDays !== null && <> ({C.days(r.ageDays)})</>}</dd>
              </dl>
              {edit && (
                <details className="admin-product-edit">
                  <summary>{K.editProduct}</summary>
                  <AdminContentEditor contentKey={`product_${p.id}`} name={locale === "ar" ? p.arabicName : p.name} locale={locale} {...edit} />
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
