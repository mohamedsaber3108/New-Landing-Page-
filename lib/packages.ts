// One shared source for the package cards on the USAM main page (owner order 017).
// The portal shows packages; the visitor pays on each product site. The portal holds
// no merchant id and no payment config (owner decision 2026-11-28).
// Prices are NOT set here: they are an owner decision (matrix LM-NF-07). Until a
// product publishes a price, the card says plans and prices live on that product.
import { isUsamHttps } from "@/lib/content/links";
import { products, trustedDomain, type ProductId } from "@/data/products";

export type PackageCard = {
  product: ProductId;
  /** Package id passed to the product checkout, e.g. edu-standard. Config, set by the owner. */
  packageId: string;
  /** Path on the product site that shows plans and checkout. Config: each site confirms its path. */
  checkoutPath: string;
  /** Display price, only when the owner has published one. Never invented. */
  price?: { en: string; ar: string };
};

// Default taken, owner may change: the /pricing path and the package ids below.
// Each product site confirms its own path and ids before launch.
export const packageCards: PackageCard[] = [
  { product: "education", packageId: "education-plans", checkoutPath: "/pricing" },
  { product: "career", packageId: "career-plans", checkoutPath: "/pricing" },
  { product: "freelancing", packageId: "freelancing-plans", checkoutPath: "/pricing" },
  { product: "kids", packageId: "kids-plans", checkoutPath: "/pricing" },
  { product: "languages", packageId: "languages-plans", checkoutPath: "/#pricing" },
  { product: "communities", packageId: "communities-plans", checkoutPath: "/pricing" },
];

/** Link of a paid or free plan: the product's own pricing page from the catalogue, with the plan, interval and language. */
export function planUrl(pricingUrl: string | null, o: { plan: string; interval: "month" | "year"; lang: "en" | "ar" }): string | null {
  if (!pricingUrl || !isUsamHttps(pricingUrl)) return null;
  const url = new URL(pricingUrl);
  url.searchParams.set("package", o.plan);
  url.searchParams.set("interval", o.interval);
  url.searchParams.set("lang", o.lang);
  url.searchParams.set("from", "usam");
  return url.toString();
}

/** Link to the product checkout. Only trusted product hosts; query has the package id and a source tag only (no personal data). */
export function checkoutUrl(
  card: PackageCard,
  domain: string | undefined = products.find((p) => p.id === card.product)?.domain,
): string {
  if (!domain) return "/pricing";
  const base = trustedDomain(domain);
  if (base === "/") return "/pricing";
  // checkoutPath must be a path on the product host; anything else falls back to the product root.
  const path = card.checkoutPath.startsWith("/") && !card.checkoutPath.startsWith("//") ? card.checkoutPath : "/";
  const url = new URL(path, base);
  if (url.hostname !== new URL(base).hostname) return base;
  url.searchParams.set("package", card.packageId);
  url.searchParams.set("from", "usam");
  return url.toString();
}
