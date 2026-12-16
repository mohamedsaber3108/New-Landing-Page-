"use client";

// R14b: product registry, read-only (health:view). The same list the public
// GET /api/v1/products and the product cards use (data/products.ts): site,
// account need, pricing page and when those facts were last checked. A check
// older than REVIEW_DUE_DAYS is flagged. Changing a fact is a reviewed code change
// (no owner-confirmed facts may be invented here).
import { useId, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { products } from "@/data/products";
import { REVIEW_DUE_DAYS, reviewStatus } from "@/lib/product-review";

const COPY = {
  en: {
    heading: "Product registry", intro: `The products the site links to. A check older than ${REVIEW_DUE_DAYS} days is flagged. Facts change only in a reviewed code change.`,
    site: "Site", account: "Account", pricing: "Pricing page", checked: "Facts checked", none: "not known yet",
    accounts: { required: "needed", not_required: "not needed", unknown: "not known yet" } as Record<string, string>,
    days: (n: number) => (n === 1 ? "1 day ago" : `${n} days ago`), due: "check due", ok: "up to date", bad: "date not readable",
  },
  ar: {
    heading: "سجل المنتجات", intro: `المنتجات التي يحيل إليها الموقع. يُعلَّم الفحص الأقدم من ${REVIEW_DUE_DAYS} يومًا. تتغير المعلومات فقط بتعديل مراجَع في الكود.`,
    site: "الموقع", account: "الحساب", pricing: "صفحة الأسعار", checked: "آخر فحص للمعلومات", none: "غير معروف بعد",
    accounts: { required: "مطلوب", not_required: "غير مطلوب", unknown: "غير معروف بعد" } as Record<string, string>,
    days: (n: number) => `منذ ${n} يوم`, due: "يحتاج فحصًا", ok: "محدّث", bad: "التاريخ غير مقروء",
  },
} as const;

export function AdminProducts({ locale }: { locale: AdminLocale }) {
  const C = COPY[locale];
  const ids = useId();
  // One clock for the whole render; the screen is not live.
  const [now] = useState(() => Date.now());
  return (
    <section className="admin-products" aria-labelledby={`${ids}-h`}>
      <h3 id={`${ids}-h`}>{C.heading}</h3>
      <p>{C.intro}</p>
      <ul className="admin-audit-list">
        {products.map((p) => {
          const r = reviewStatus(p.reviewedAt, now);
          return (
            <li key={p.id} className={"admin-audit-row" + (r.due ? " result-failed" : " result-success")} data-product={p.id} data-review-due={r.due}>
              <div className="admin-lead-head">
                <h4>{locale === "ar" ? p.arabicName : p.name}</h4>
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}
