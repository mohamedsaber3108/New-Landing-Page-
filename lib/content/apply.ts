// P6: apply published page text over the built-in text. Safe in client code (no database).
import type { Product } from "@/data/products";
import type { Lang, Values } from "./registry";
import { isUsamHttps } from "./links";

export type PublicOverrides = {
  home?: Partial<Record<Lang, Values>>;
  contact?: Partial<Record<Lang, Values>>;
  /** Inner pages of lib/copy/rich.ts, by slug. */
  pages?: Record<string, Partial<Record<Lang, Values>>>;
  products?: Record<string, Partial<Record<Lang, Values>>>;
};

const text = (v: string | undefined, fallback: string) => (v && v.trim() ? v : fallback);

/** A product with the published description, tags and links. A link that is not https on usamif.com is ignored. */
export function patchProduct(p: Product, o: PublicOverrides | undefined): Product {
  const e = o?.products?.[p.id];
  if (!e) return p;
  const tags = (v: Values | undefined, fallback: string[]) => {
    const t = (v?.tags ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    return t.length ? t : fallback;
  };
  const site = e.en?.siteUrl || e.ar?.siteUrl || "";
  const pricing = e.en?.pricingUrl || e.ar?.pricingUrl || "";
  return {
    ...p,
    description: text(e.en?.description, p.description),
    arabicDescription: text(e.ar?.description, p.arabicDescription),
    features: tags(e.en, p.features),
    arabicFeatures: tags(e.ar, p.arabicFeatures),
    domain: site && isUsamHttps(site) ? site : p.domain,
    pricingUrl: pricing && isUsamHttps(pricing) ? pricing : p.pricingUrl,
  };
}
