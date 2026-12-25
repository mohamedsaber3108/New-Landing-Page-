// Warnings while editing. They never block saving and never change a price.
import type { Catalogue, FeatureValue, Product } from "./schema";

export type WarningCode = "price_not_higher" | "limit_smaller" | "bundle_not_cheaper" | "annual_high" | "annual_low" | "egp_low";
export type Warning = { code: WarningCode; product: string; plan: string; detail?: string };
const BUNDLE = "all";
const EGP_LOW = 0.4;

/** Size of a limit, to compare two plans. Text typed by staff has no size. */
function size(v: FeatureValue | undefined): number | null {
  if (v === undefined || v === false) return 0;
  if (v === true) return Infinity;
  if (typeof v === "number") return v;
  if (typeof v !== "string") return null;
  const m = /^(\d+)(M?)/.exec(v);
  return m ? Number(m[1]) * (m[2] ? 1_000_000 : 1) : null;
}

/** `egpPerUsd` is information only (row "info:EGP"). It is never used to make a price. */
export function checks(c: Catalogue, egpPerUsd: number | null = null): Warning[] {
  const out: Warning[] = [];
  const egTax = c.taxes.find((t) => t.country === "EG" && t.mode === "included")?.ratePercent ?? 0;
  for (const p of c.products) {
    const plans = p.plans.filter((x) => x.visible);
    plans.forEach((x, i) => {
      const w = (code: WarningCode, detail?: string) => out.push({ code, product: p.id, plan: x.id, ...(detail ? { detail } : {}) });
      const below = plans[i - 1];
      if (below && x.price.usd && below.price.usd && x.price.usd.month <= below.price.usd.month) w("price_not_higher", below.id);
      else if (below && x.price.egp && below.price.egp && x.price.egp.month <= below.price.egp.month) w("price_not_higher", below.id);
      if (below) for (const f of p.features) {
        const a = size(f.values[below.id]); const b = size(f.values[x.id]);
        if (a !== null && b !== null && b < a) w("limit_smaller", f.id);
      }
      for (const m of [x.price.usd, x.price.egp]) {
        if (!m || m.month === 0) continue;
        if (m.year > 12 * m.month) { w("annual_high"); break; }
        if (m.year < 8 * m.month) { w("annual_low"); break; }
      }
      if (egpPerUsd && x.price.usd?.month && x.price.egp && x.price.egp.month / (1 + egTax / 100) / egpPerUsd < x.price.usd.month * (1 - EGP_LOW)) w("egp_low");
    });
  }
  const bundle = c.products.find((p) => p.id === BUNDLE);
  if (bundle) for (const b of bundle.plans.filter((x) => x.visible)) {
    const parts = c.products.filter((p) => p.id !== BUNDLE && p.visible).map((p: Product) => p.plans.find((x) => x.id === b.id && x.visible)?.price.usd?.month ?? null).filter((v) => v !== null);
    if (b.price.usd && parts.length > 1 && b.price.usd.month >= parts.reduce((s, v) => s + v, 0)) out.push({ code: "bundle_not_cheaper", product: BUNDLE, plan: b.id });
  }
  return out;
}
