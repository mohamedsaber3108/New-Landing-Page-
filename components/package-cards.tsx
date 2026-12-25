import { ExternalLink } from "lucide-react";
import { products } from "@/data/products";
import { PRODUCT_PRICING } from "@/lib/marketing/prices";

type Locale = "en" | "ar";

// One card per product, same layout for all six. Each button opens that product's own pricing page.
// usamif.com shows no plan names, prices or currencies (lib/marketing/prices.ts).
export function PackageCards({ locale, skip = [] }: { locale: Locale; skip?: string[] }) {
  const ar = locale === "ar";
  return (
    <section className="packages-section section-shell" id="packages" aria-labelledby="packages-title">
      <div className="section-heading">
        <span>{ar ? "الباقات" : "PACKAGES"}</span>
        <h2 id="packages-title">{ar ? "اختر منتجًا لترى خططه." : "Pick a product to see its plans."}</h2>
        <p>{ar ? "لكل منتج صفحة خططه الخاصة. تختار وتدفع هناك." : "Each product has its own plans. You choose and pay on the product site."}</p>
      </div>
      {/* role=list kept on purpose: Safari/VoiceOver drops list semantics when list-style is none. */}
      {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ul className="package-grid" role="list">
        {PRODUCT_PRICING.filter((pp) => !skip.includes(pp.id)).map((pp) => {
          const product = products.find((p) => p.id === pp.id);
          const name = pp.name[locale];
          const cta = ar ? "اعرض الباقات والأسعار" : "See plans and pricing";
          return (
            <li key={pp.id} className={"package-card " + (product?.tone ?? "mint")} data-package={pp.id}>
              <h3>{name}</h3>
              <p className="package-price">{pp.blurb[locale]}</p>
              <ul className="package-features">{pp.tags[locale].map((f) => <li key={f}>{f}</li>)}</ul>
              <a className="primary-button package-cta" href={pp.url} target="_blank" rel="noopener noreferrer" aria-label={cta + (ar ? "، " : ", ") + name + (ar ? " (يفتح في تبويب جديد)" : " (opens in a new tab)")}>
                {cta}<ExternalLink size={16} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
