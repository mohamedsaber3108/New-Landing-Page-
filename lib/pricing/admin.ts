// Rules shared by the plans admin route: what each role may change, ids that stay, and the facts for the preflight.
import { isUsamHttps } from "@/lib/content/links";
import { cairoLocalToMs } from "@/lib/content/cairo-time";
import type { Catalogue, Product } from "./schema";

/** Changes that only a Super Admin makes, even in a draft. Gives the first one found, or null. */
export function needsOwner(before: Catalogue | null, after: Catalogue): string | null {
  if (after.policyChecked && !before?.policyChecked) return "policyChecked";
  for (const p of after.products) {
    const old = before?.products.find((x) => x.id === p.id);
    if (p.pricesPublic && !old?.pricesPublic) return `${p.id}.pricesPublic`;
    for (const f of p.features) if (f.status === "live" && old?.features.find((x) => x.id === f.id)?.status === "hold") return `${p.id}.${f.id}`;
  }
  return null;
}

/** A published product, plan or feature is hidden, never deleted: product sites may use its id. */
export function removedId(published: Catalogue | null, after: Catalogue): string | null {
  for (const p of published?.products ?? []) {
    const now = after.products.find((x) => x.id === p.id);
    if (!now) return p.id;
    for (const k of ["plans", "features"] as const) for (const x of p[k]) if (!now[k].some((y) => y.id === x.id)) return `${p.id}.${x.id}`;
  }
  return null;
}

const offersOf = (c: Catalogue | null) => (c?.products ?? []).flatMap((p) => p.plans.flatMap((x) => (x.offer ? [{ at: `${p.id}.${x.id}`, offer: x.offer }] : [])));
/** An offer that ended cannot start again with the same id. */
export function restartedOffer(published: Catalogue | null, after: Catalogue, now = Date.now()): string | null {
  const live = offersOf(published);
  for (const { offer } of offersOf(after)) {
    const same = live.find((o) => o.offer.id === offer.id)?.offer;
    const ended = same ? (cairoLocalToMs(same.end) ?? 0) <= now && same.end !== offer.end : published?.usedOffers.includes(offer.id);
    if (ended) return offer.id;
  }
  return null;
}
export function withUsedOffers(published: Catalogue | null, after: Catalogue): Catalogue {
  const used = [...new Set([...(published?.usedOffers ?? []), ...offersOf(after).map((o) => o.offer.id)])];
  return { ...after, usedOffers: used.slice(-500) };
}

/** Does the plan button lead somewhere real? Only a page on usamif.com is ever asked. */
export async function buttonWorks(p: Product): Promise<boolean> {
  if (p.cta !== "open_product") return p.cta === "request"; // The request form is a page of this site. Checkout is off until phase 11.
  if (!p.pricingUrl || !isUsamHttps(p.pricingUrl)) return false;
  try {
    return (await fetch(p.pricingUrl, { signal: AbortSignal.timeout(3000), redirect: "follow" })).status === 200;
  } catch {
    return false;
  }
}
export async function buttonFacts(products: Product[]): Promise<Record<string, boolean>> {
  return Object.fromEntries(await Promise.all(products.map(async (p) => [p.id, await buttonWorks(p)] as const)));
}
