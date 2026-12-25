// What must be true before the prices of a product show on usamif.com. The admin lists every line with its
// state, and the server refuses to publish when a line is false, even if the button is forced.
import { priceKey, type Catalogue, type Product } from "./schema";
import { valueText } from "./view";

export type PreflightId = "complete" | "features" | "site" | "rates" | "policy" | "button";
export type PreflightLine = { id: PreflightId; ok: boolean; detail?: string };
export type PreflightFacts = { ratesFresh: boolean; buttonWorks: Record<string, boolean | undefined> };
const MIN_LIVE = 3;

function featuresLine(p: Product): PreflightLine {
  const live = p.features.filter((f) => f.visible && f.status === "live");
  const plans = p.plans.filter((x) => x.visible);
  const has = (planId: string) => live.filter((f) => valueText(f.values[planId], "en") !== false).length;
  for (const [i, x] of plans.entries()) {
    if (has(x.id) < MIN_LIVE) return { id: "features", ok: false, detail: x.id };
    const below = plans[i - 1];
    if (below && live.every((f) => valueText(f.values[x.id], "en") === valueText(f.values[below.id], "en"))) return { id: "features", ok: false, detail: x.id };
  }
  return { id: "features", ok: plans.length > 0 };
}

export function preflight(c: Catalogue, p: Product, facts: PreflightFacts): PreflightLine[] {
  return [
    // The schema already refuses missing text or prices, so a visible product with a visible plan is complete.
    { id: "complete", ok: p.visible && p.plans.some((x) => x.visible) },
    featuresLine(p),
    { id: "site", ok: p.siteCheck?.key === priceKey(p) },
    { id: "rates", ok: facts.ratesFresh },
    { id: "policy", ok: c.policyChecked },
    { id: "button", ok: facts.buttonWorks[p.id] === true },
  ];
}

/** Lines that stop publishing. A product that is already public may change its price at once: staff then get a reminder about the product site. */
export function blocking(c: Catalogue, published: Catalogue | null, facts: PreflightFacts): { product: string; line: PreflightId }[] {
  return c.products.filter((p) => p.pricesPublic).flatMap((p) => {
    const already = published?.products.some((x) => x.id === p.id && x.pricesPublic) ?? false;
    return preflight(c, p, facts).filter((l) => !l.ok && !(already && (l.id === "site" || l.id === "rates" || l.id === "button"))).map((l) => ({ product: p.id, line: l.id }));
  });
}
