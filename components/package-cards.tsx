import { ExternalLink } from "lucide-react";
import { products } from "@/data/products";
import { checkoutUrl, packageCards } from "@/lib/packages";

type Locale = "en" | "ar";

// Package cards on the USAM main page (owner order 017, blueprint LND-UI-03).
// The visitor chooses a product here and pays on that product site.
export function PackageCards({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  return (
    <section className="packages-section section-shell" id="packages" aria-labelledby="packages-title">
      <div className="section-heading">
        <span>{ar ? "الباقات" : "PACKAGES"}</span>
        <h2 id="packages-title">{ar ? "اختر باقة المنتج المناسب." : "Choose a package for the right product."}</h2>
        <p>{ar ? "تعرض يوزم الباقات هنا. الدفع يتم على موقع كل منتج، بشروطه وطرق دفعه." : "USAM shows the packages here. You pay on each product site, under its own terms and payment methods."}</p>
      </div>
      <ul className="package-grid" role="list">
        {packageCards.map((card) => {
          const product = products.find((p) => p.id === card.product);
          if (!product) return null;
          const name = ar ? product.arabicName : product.name;
          const features = (ar ? product.arabicFeatures : product.features).slice(0, 3);
          return (
            <li key={card.product} className={"package-card " + product.tone} data-package={card.packageId}>
              <h3>{name}</h3>
              <p className="package-price">{card.price ? (ar ? card.price.ar : card.price.en) : (ar ? "الخطط والأسعار على موقع المنتج" : "Plans and prices on the product site")}</p>
              <ul className="package-features">{features.map((f) => <li key={f}>{f}</li>)}</ul>
              <a className="primary-button package-cta" href={checkoutUrl(card)} target="_blank" rel="noopener noreferrer" aria-label={ar ? "عرض باقات " + name + " (يفتح في تبويب جديد)" : "See " + name + " packages (opens in a new tab)"}>
                {ar ? "عرض الباقات" : "See packages"}<ExternalLink size={16} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
      <p className="package-note">{ar ? "لا تجمع يوزم أي بيانات دفع. الأسعار المعروضة على موقع المنتج هي المرجع." : "USAM collects no payment details. The prices shown on the product site are the reference."}</p>
    </section>
  );
}
