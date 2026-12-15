import { ExternalLink } from "lucide-react";
import { products } from "@/data/products";
import { checkoutUrl, packageCards } from "@/lib/packages";
import { PRODUCT_PRICING } from "@/lib/marketing/prices";

type Locale = "en" | "ar";

// Package cards on the USAM main page (owner order 017, blueprint LND-UI-03).
// The visitor chooses a product here and pays on that product site.
export function PackageCards({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  return (
    <section className="packages-section section-shell" id="packages" aria-labelledby="packages-title">
      <div className="section-heading">
        <span>{ar ? "الباقات" : "PACKAGES"}</span>
        <h2 id="packages-title">{ar ? "اختر منتجًا لترى خططه." : "Pick a product to see its plans."}</h2>
        <p>{ar ? "يعرض موقع كل منتج خططه وأسعاره، والدفع يتم هناك." : "Each product site shows its own plans and prices; you pay there."}</p>
      </div>
      {/* role=list kept on purpose: Safari/VoiceOver drops list semantics when list-style is none. */}
      {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ul className="package-grid" role="list">
        {PRODUCT_PRICING.map((pp) => {
          // Four products keep their package hand-off link; Languages and Communities link to their pricing page directly.
          const card = packageCards.find((c) => c.product === pp.id);
          const product = products.find((p) => p.id === pp.id);
          const name = pp.name[locale];
          const features = product ? (ar ? product.arabicFeatures : product.features).slice(0, 3) : [];
          const href = card ? checkoutUrl(card) : pp.url;
          return (
            <li key={pp.id} className={"package-card " + (product?.tone ?? "mint")} data-package={card?.packageId ?? pp.id}>
              <h3>{name}</h3>
              {/* Prices exactly as written on the product's own pricing page (lib/marketing/prices.ts); none are invented. */}
              {pp.plans.length > 0 ? (
                <ul className="package-prices" lang={pp.lang} dir={pp.lang === "ar" ? "rtl" : "ltr"}>
                  {/* Each piece carries the product page's own language, so readers and the Arabic check treat it as quoted text. */}
                  {pp.plans.map((pl) => <li key={pl.name}><span lang={pp.lang}>{pl.name}</span> <b><span lang={pp.lang}>{pl.price}</span></b>{pl.period && <> <span lang={pp.lang}>{pl.period}</span></>}</li>)}
                </ul>
              ) : (
                <p className="package-price">{ar ? "الخطط والأسعار على موقع المنتج" : "Plans and prices on the product site"}</p>
              )}
              {features.length > 0 && <ul className="package-features">{features.map((f) => <li key={f}>{f}</li>)}</ul>}
              <a className="primary-button package-cta" href={href} target="_blank" rel="noopener noreferrer" aria-label={ar ? "عرض الباقات، " + name + " (يفتح في تبويب جديد)" : "See packages, " + name + " (opens in a new tab)"}>
                {ar ? "عرض الباقات" : "See packages"}<ExternalLink size={16} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
      <p className="package-note">{ar ? "لا تجمع يوزام أي بيانات دفع. الأسعار المعروضة على موقع المنتج هي المرجع." : "USAM collects no payment details. The prices shown on the product site are the reference."}</p>
    </section>
  );
}
