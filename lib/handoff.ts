// LM-NF-01: goal hand-off to a product (matrix LND-FEAT-01).
// When the guide or a journey step sends a visitor to a product, the link
// says where they came from, the page language and a coded goal, so the
// product can open in the same language and start in the right place.
// Only fixed codes go in the URL: never the visitor's typed words, a name, an
// e-mail or any id. level and hours are not sent: the portal does not ask for
// them, and it never invents them. Unknown hosts fall back to "/".
import { isUsamHttps } from "@/lib/content/links";
import { products, trustedDomain, type ProductId } from "@/data/products";

/** Fixed goal codes, one per product starting point. */
export const HANDOFF_GOALS = {
  education: "learn-skill",
  career: "career-prep",
  freelancing: "freelance-work",
  kids: "kids-explore",
  languages: "speak-language",
  communities: "join-community",
} as const satisfies Record<ProductId, string>;

export type HandoffGoal = (typeof HANDOFF_GOALS)[ProductId];

export function handoffUrl(id: ProductId, opts: { lang: "en" | "ar"; goal?: boolean; /** A published product link (already checked); the built-in one is used when absent. */ domain?: string }): string {
  const product = products.find((p) => p.id === id);
  if (!product) return "/";
  const base = opts.domain && isUsamHttps(opts.domain) ? opts.domain : trustedDomain(product.domain);
  if (base === "/") return "/";
  const url = new URL(base);
  url.searchParams.set("from", "usam");
  url.searchParams.set("lang", opts.lang === "ar" ? "ar" : "en");
  if (opts.goal) url.searchParams.set("goal", HANDOFF_GOALS[id]);
  return url.toString();
}
