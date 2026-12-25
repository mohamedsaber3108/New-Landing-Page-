// The plans catalogue: one JSON document with every product, plan, price, limit and feature.
// A wrong value stops here, when it is saved, not on the public page.
// Money is always whole minor units (cents, piastres). Only fromSeed() reads decimals.
import { z } from "zod";
import { isUsamHttps } from "@/lib/content/links";
import { cairoLocalToMs } from "@/lib/content/cairo-time";
import { isCountry } from "./regions";
import { isValueCode } from "./value-labels";

const slug = z.string().max(40).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use small letters, numbers and dashes.");
const plain = (max: number) => z.string().trim().max(max).regex(/^[^<>]*$/, "Angle brackets are not allowed.");
const both = (max: number) => z.strictObject({ en: plain(max).min(1), ar: plain(max).min(1) });
const amount = z.number().int().min(0).max(10_000_000);
const price = z.strictObject({ month: amount, year: amount }).refine((p) => p.year <= 12 * p.month, "The annual price is above 12 months.");
const prices = z.strictObject({ usd: price.nullable(), egp: price.nullable() });
const country = z.string().refine(isCountry, "Unknown country code.");
const countries = z.union([z.literal("all"), z.array(country).min(1).max(250)]);
const proofLink = (v: string) => /^\/docs(\/[a-z0-9-]+)*$/.test(v) || /^https:\/\/[^\s<>"]+$/.test(v);
const link = z.string().max(300).refine((v) => isUsamHttps(v) || /^\/[a-z0-9/-]*$/.test(v), "Use an https link on usamif.com or a path on this site.");
const cairo = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Use a date and a time.");

const offer = z.strictObject({
  id: slug, label: both(80), start: cairo, end: cairo, countries,
  percent: z.number().int().min(1).max(90).nullable(),
  price: prices.nullable(),
}).refine((o) => (o.percent === null) !== (o.price === null), "Give a percent or a fixed price, not both.")
  .refine((o) => (cairoLocalToMs(o.end) ?? 0) > (cairoLocalToMs(o.start) ?? 0), "The offer must end after it starts.");

const plan = z.strictObject({
  id: slug, name: both(40), summary: both(160), button: both(40).nullable(),
  visible: z.boolean(), countries, highlight: z.boolean(), price: prices, offer: offer.nullable(),
});

const value = z.union([z.boolean(), z.number().int().min(0).max(1_000_000), z.string().refine(isValueCode, "Unknown short code. Type the text in both languages."), both(60)]);
const feature = z.strictObject({
  id: slug, label: both(120), values: z.record(slug, value), visible: z.boolean(),
  status: z.enum(["live", "confirm", "hold"]), evidence: plain(300),
}).refine((f) => f.status !== "live" || proofLink(f.evidence), "A live row needs a proof: an https link or a Docs path.");

const product = z.strictObject({
  id: slug, name: both(60), visible: z.boolean(), pricesPublic: z.boolean(),
  cta: z.enum(["open_product", "request", "checkout"]), pricingUrl: link.nullable(),
  /** Staff saw the same prices on the product site. `key` is priceKey() at that time, so a new price clears the tick by itself. */
  siteCheck: z.strictObject({ url: z.string().refine(isUsamHttps, "Use an https link on usamif.com."), key: z.string().max(4000) }).nullable(),
  plans: z.array(plan).min(1).max(12), features: z.array(feature).max(80),
});

const tax = z.strictObject({
  country, ratePercent: z.number().min(0).max(50), mode: z.enum(["included", "added"]),
  source: plain(200), verifiedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export const catalogueSchema = z.strictObject({
  schemaVersion: z.literal(1),
  settings: z.strictObject({ defaultRegion: country, showPerDay: z.boolean() }),
  products: z.array(product).min(1).max(20),
  singleCourse: z.strictObject({ visible: z.boolean(), levels: z.array(z.strictObject({ id: z.enum(["beginner", "intermediate", "advanced"]), usd: amount, egp: amount })).max(3) }),
  topUp: z.strictObject({ visible: z.boolean(), balance: z.string().refine(isValueCode), usd: amount.nullable(), egp: amount.nullable() }),
  taxes: z.array(tax).max(250),
  /** A Super Admin read the published /payments text and it states the USD and EGP rule. */
  policyChecked: z.boolean(),
  /** Offers that already ran. An ended offer never starts again with the same id. Kept by the server. */
  usedOffers: z.array(slug).max(500),
}).superRefine((c, ctx) => {
  const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  const unique = (ids: string[], path: (string | number)[]) => { if (new Set(ids).size !== ids.length) bad(path, "Two items have the same id."); };
  unique(c.products.map((p) => p.id), ["products"]);
  unique(c.taxes.map((t) => t.country), ["taxes"]);
  unique(c.singleCourse.levels.map((l) => l.id), ["singleCourse", "levels"]);
  if (c.topUp.visible && c.topUp.usd === null && c.topUp.egp === null) bad(["topUp"], "Give the top-up a price before it shows.");
  c.products.forEach((p, i) => {
    unique(p.plans.map((x) => x.id), ["products", i, "plans"]);
    unique(p.features.map((x) => x.id), ["products", i, "features"]);
    const planIds = new Set(p.plans.map((x) => x.id));
    p.plans.forEach((x, j) => {
      if (!x.visible) return;
      if (!x.price.usd) bad(["products", i, "plans", j, "price", "usd"], "A visible plan needs a USD price.");
      if (!x.price.egp && soldIn(x.countries, "EG")) bad(["products", i, "plans", j, "price", "egp"], "A plan sold in Egypt needs an EGP price.");
      if (x.offer?.price && (!x.offer.price.usd || (soldIn(x.countries, "EG") && !x.offer.price.egp))) bad(["products", i, "plans", j, "offer"], "A fixed offer needs the same currencies as the plan.");
    });
    p.features.forEach((f, j) => { for (const k of Object.keys(f.values)) if (!planIds.has(k)) bad(["products", i, "features", j, "values", k], "This plan does not exist."); });
  });
});

export type Catalogue = z.infer<typeof catalogueSchema>;
export type Product = Catalogue["products"][number];
export type Plan = Product["plans"][number];
export type Feature = Product["features"][number];
export type Offer = NonNullable<Plan["offer"]>;
export type Price = NonNullable<Plan["price"]["usd"]>;
export type FeatureValue = Feature["values"][string];

export const soldIn = (list: "all" | string[], region: string): boolean => list === "all" || list.includes(region);

/** Every price of a product in one line. Used to know that a price changed after staff checked the product site. */
export const priceKey = (p: Product): string =>
  p.plans.filter((x) => x.visible).map((x) => `${x.id}:${[x.price.usd, x.price.egp].map((m) => (m ? `${m.month}/${m.year}` : "-")).join(",")}`).join(";");

/** First problem as "products.education.plans.pro.price.usd: message", with ids in place of list numbers. */
export function firstIssue(error: z.ZodError, doc: unknown): string {
  const issue = error.issues[0];
  let at = doc as Record<string | number, unknown> | undefined;
  const path = issue.path.map((k) => {
    at = at?.[k as string] as typeof at;
    const id = typeof k === "number" ? ((at as { id?: unknown; country?: unknown })?.id ?? (at as { country?: unknown })?.country) : undefined;
    return typeof id === "string" ? id : String(k);
  });
  return `${path.join(".")}: ${issue.message}`;
}

type Seed = typeof import("@/data/pricing-seed.json");
/** The starting draft. Decimals in the file become whole minor units. */
export function fromSeed(seed: Seed): Catalogue {
  const minor = (v: number) => Math.round(v * 100);
  const money = (m: { month: number; year: number } | null) => (m ? { month: minor(m.month), year: minor(m.year) } : null);
  return catalogueSchema.parse({
    schemaVersion: 1,
    settings: { defaultRegion: seed.settings.defaultRegion, showPerDay: seed.settings.showPerDay },
    products: seed.products.map((p) => ({
      id: p.id, name: p.name, visible: true, pricesPublic: false, cta: p.cta, pricingUrl: p.pricingUrl, siteCheck: null,
      plans: p.plans.map((x) => ({ id: x.id, name: x.name, summary: x.summary, button: null, visible: x.visible, countries: x.countries, highlight: x.highlight, price: { usd: money(x.price.usd), egp: money(x.price.egp) }, offer: null })),
      features: p.features.map((f) => ({ id: f.id, label: f.label, values: f.values, visible: true, status: f.status, evidence: f.evidence })),
    })),
    singleCourse: { visible: false, levels: seed.singleCourse.levels.map((l) => ({ id: l.id, usd: minor(l.usd), egp: minor(l.egp) })) },
    topUp: { visible: false, balance: seed.topUp.balance, usd: seed.topUp.usd === null ? null : minor(seed.topUp.usd), egp: minor(seed.topUp.egp) },
    taxes: seed.taxes.map((t) => ({ country: t.country, ratePercent: t.ratePercent, mode: t.mode, source: t.source, verifiedOn: null })),
    policyChecked: false, usedOffers: [],
  });
}
