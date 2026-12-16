import { ExternalLink } from "lucide-react";
import { trustedDomain, type Product } from "@/data/products";

type Locale = "en" | "ar";

// LM-NF-19: facts on a product destination card. Every field comes from data/products.ts.
// When a fact is unknown the card says "check inside the product". It never shows a price.
// Dates use fixed month names and Western digits, like the rest of the site copy (no Intl, so server
// and browser always print the same text).
const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
} as const;

export function formatReviewed(iso: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m || +m[2] < 1 || +m[2] > 12) return iso;
  // R20 (PR 85 low): a day that does not exist in that month (2026-02-31) is shown as given, never as a date.
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (+m[3] < 1 || d.getUTCMonth() !== +m[2] - 1) return iso;
  return `${+m[3]} ${MONTHS[locale][+m[2] - 1]} ${m[1]}`;
}

/** Only an https URL is ever linked. */
export function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export function ProductFacts({ product, locale }: { product: Product; locale: Locale }) {
  const ar = locale === "ar";
  const unsure = ar ? "تحقق من داخل المنتج" : "check inside the product";
  const account = {
    required: ar ? "يلزم حساب." : "An account is needed.",
    not_required: ar ? "لا يلزم حساب." : "No account is needed.",
    unknown: unsure,
  }[product.account];
  // Only a page on a trusted product host is linked; anything else falls back to "check inside the product".
  const pricing = product.pricingUrl && isHttps(product.pricingUrl) && trustedDomain(product.pricingUrl) !== "/" ? product.pricingUrl : null;
  // PR 85 low: when both facts are unknown, say it once, not twice on the card.
  const bothUnknown = product.account === "unknown" && !pricing;
  return (
    <dl className="product-facts">
      <div><dt>{ar ? "المهمة" : "Task"}</dt><dd>{ar ? product.arabicTask : product.task}</dd></div>
      {bothUnknown ? (
        <div><dt>{ar ? "الحساب والأسعار" : "Account and pricing"}</dt><dd>{unsure}</dd></div>
      ) : (
        <>
          <div><dt>{ar ? "الحساب" : "Account"}</dt><dd>{account}</dd></div>
          <div>
            <dt>{ar ? "الأسعار" : "Pricing"}</dt>
            <dd>
              {pricing ? (
                <a href={pricing} target="_blank" rel="noopener noreferrer">
                  {ar ? "صفحة الأسعار على موقع المنتج" : "Pricing on the product site"}
                  <ExternalLink size={14} aria-hidden="true" />
                  <small className="new-tab-note">{ar ? "(يفتح في تبويب جديد)" : "(opens in a new tab)"}</small>
                </a>
              ) : unsure}
            </dd>
          </div>
        </>
      )}
      <div>
        <dt>{ar ? "آخر تحقق من سجلات يوزام" : "Checked against USAM records"}</dt>
        <dd><time dateTime={product.reviewedAt}>{formatReviewed(product.reviewedAt, locale)}</time></dd>
      </div>
    </dl>
  );
}
