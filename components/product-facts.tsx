import { ExternalLink } from "lucide-react";
import { trustedDomain, type Product } from "@/data/products";

type Locale = "en" | "ar";

// LM-NF-19: facts on a product destination card. Every field comes from data/products.ts.
// When a fact is unknown the card says "check inside the product". It never shows a price.
// Owner decision 2026-12-20: the card shows no date. The check date (reviewedAt in data/products.ts)
// stays in the data and in the admin product registry (lib/product-review.ts), never on the public site.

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
    </dl>
  );
}
