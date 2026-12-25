// What a visitor may see of the catalogue, for one country and one language. The public answer and the
// staff preview use this one function. It never returns a proof note, a held row or an exchange rate.
import { cairoLocalToMs } from "@/lib/content/cairo-time";
import { convertFromUsd } from "./convert";
import { currencyOf } from "./regions";
import { soldIn, type Catalogue, type FeatureValue, type Offer, type Plan, type Price } from "./schema";
import { taxNote, type TaxNote } from "./tax";
import { VALUE_LABELS } from "./value-labels";

export type Lang = "en" | "ar";
/** The plan of all five products. Kids is never part of it. */
export const BUNDLE = "all";
export const IN_BUNDLE = ["education", "career", "freelancing", "languages", "communities"];
export type Amount = { amount: number; currency: string; approximate: boolean; chargedAs?: { amount: number; currency: "USD" } };
export type PlanPrice = { month: Amount; year: Amount };
export type PlanView = {
  id: string; name: string; summary: string; button: string | null; highlight: boolean;
  /** Bundle only: the same plan bought in each of the five products, when all five prices are public. */
  separate: PlanPrice | null;
  price: PlanPrice | null; before: PlanPrice | null; offer: { label: string; endsAt: string } | null;
};
export type FeatureView = { id: string; label: string; values: Record<string, boolean | string> };
export type ProductView = { id: string; name: string; cta: Catalogue["products"][number]["cta"]; pricingUrl: string | null; pricesPublic: boolean; plans: PlanView[]; features: FeatureView[] };
export type PlansView = {
  region: string; currency: string; tax: TaxNote; showPerDay: boolean; products: ProductView[];
  courses: { id: string; price: Amount }[]; topUp: { balance: string; price: Amount } | null;
};
/** Currency -> units for one USD. A missing or old rate is simply not in the map: the price is then in USD. */
export type Rates = ReadonlyMap<string, number>;

function toAmount(usd: number | null, egp: number | null, region: string, rates: Rates): Amount | null {
  if (region === "EG") return egp === null ? null : { amount: egp / 100, currency: "EGP", approximate: false };
  if (usd === null) return null;
  const inUsd: Amount = { amount: usd / 100, currency: "USD", approximate: false };
  const currency = currencyOf(region);
  const rate = rates.get(currency);
  if (currency === "USD" || rate === undefined || usd === 0) return inUsd;
  return { amount: convertFromUsd(usd, rate, currency), currency, approximate: true, chargedAs: { amount: usd / 100, currency: "USD" } };
}
function planPrice(p: { usd: Price | null; egp: Price | null }, region: string, rates: Rates): PlanPrice | null {
  const month = toAmount(p.usd?.month ?? null, p.egp?.month ?? null, region, rates);
  const year = toAmount(p.usd?.year ?? null, p.egp?.year ?? null, region, rates);
  return month && year ? { month, year } : null;
}

export function offerActive(o: Offer | null, region: string, now: number): o is Offer {
  return !!o && soldIn(o.countries, region) && now >= (cairoLocalToMs(o.start) ?? Infinity) && now < (cairoLocalToMs(o.end) ?? 0);
}
const cut = (m: Price | null, percent: number): Price | null => (m ? { month: Math.round(m.month * (1 - percent / 100)), year: Math.round(m.year * (1 - percent / 100)) } : null);

function planView(x: Plan, lang: Lang, region: string, rates: Rates, now: number, showPrice: boolean): PlanView | null {
  const base = planPrice(x.price, region, rates);
  if (!base) return null; // Not sold here. It is never converted from another price.
  const on = showPrice && offerActive(x.offer, region, now) ? x.offer : null;
  const now_ = on ? planPrice(on.price ?? { usd: cut(x.price.usd, on.percent!), egp: cut(x.price.egp, on.percent!) }, region, rates) : null;
  return {
    id: x.id, name: x.name[lang], summary: x.summary[lang], button: x.button?.[lang] ?? null, highlight: x.highlight,
    separate: null,
    price: showPrice ? (now_ ?? base) : null, before: now_ ? base : null,
    offer: on && now_ ? { label: on.label[lang], endsAt: new Date(cairoLocalToMs(on.end)!).toISOString() } : null,
  };
}
export function valueText(v: FeatureValue | undefined, lang: Lang): boolean | string {
  if (v === undefined || typeof v === "boolean") return v ?? false;
  if (typeof v === "number") return String(v);
  return typeof v === "string" ? VALUE_LABELS[v][lang] : v[lang];
}

/** `draft` (staff preview only) shows prices that are still off, and rows that still wait for a proof. */
export function plansView(c: Catalogue, o: { region: string; lang: Lang; rates: Rates; now?: number; draft?: boolean }): PlansView {
  const { region, lang, rates, draft = false } = o;
  const now = o.now ?? Date.now();
  const products = c.products.filter((p) => p.visible && (draft || p.pricesPublic)).map((p): ProductView => {
    const plans = p.plans.filter((x) => x.visible && soldIn(x.countries, region)).map((x) => planView(x, lang, region, rates, now, true)).filter((x) => x !== null);
    return {
      id: p.id, name: p.name[lang], cta: p.cta, pricingUrl: p.pricingUrl, pricesPublic: p.pricesPublic, plans,
      features: p.features.filter((f) => f.visible && (f.status === "live" || (draft && f.status === "confirm")))
        .map((f) => ({ id: f.id, label: f.label[lang], values: Object.fromEntries(plans.map((x) => [x.id, valueText(f.values[x.id], lang)])) })),
    };
  }).filter((p) => p.plans.length > 0);
  const bundle = products.find((p) => p.id === BUNDLE);
  for (const x of bundle?.plans ?? []) {
    const parts = IN_BUNDLE.map((id) => (products.some((p) => p.id === id) ? c.products.find((p) => p.id === id)?.plans.find((y) => y.id === x.id && y.visible && soldIn(y.countries, region)) : undefined));
    if (parts.some((y) => !y)) continue;
    const sum = (cur: "usd" | "egp"): Price | null => parts.reduce<Price | null>((t, y) => { const m = y!.price[cur]; return t && m ? { month: t.month + m.month, year: t.year + m.year } : null; }, { month: 0, year: 0 });
    x.separate = planPrice({ usd: sum("usd"), egp: sum("egp") }, region, rates);
  }
  const shown = draft || products.some((p) => p.id === "education");
  const top = c.topUp.visible && shown ? toAmount(c.topUp.usd, c.topUp.egp, region, rates) : null;
  const currency = products.flatMap((p) => p.plans).map((x) => x.price?.month).find((m) => m && m.amount > 0)?.currency ?? (region === "EG" ? "EGP" : rates.has(currencyOf(region)) ? currencyOf(region) : "USD");
  return {
    region, currency, tax: taxNote(c.taxes, region), showPerDay: c.settings.showPerDay, products,
    courses: c.singleCourse.visible && shown ? c.singleCourse.levels.map((l) => ({ id: l.id, price: toAmount(l.usd, l.egp, region, rates)! })) : [],
    topUp: top ? { balance: VALUE_LABELS[c.topUp.balance][lang], price: top } : null,
  };
}
