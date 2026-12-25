// Upgrade phases 4 and 5: the plans catalogue, warnings, preflight, currency and tax. No database, no network.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ env: {} }));
import seed from "@/data/pricing-seed.json";
import { needsOwner, removedId, restartedOffer, withUsedOffers } from "@/lib/pricing/admin";
import { checks } from "@/lib/pricing/checks";
import { DECIMALS, MAX_DRIFT, convertFromUsd } from "@/lib/pricing/convert";
import { changes, summary } from "@/lib/pricing/diff";
import { blocking, preflight, type PreflightFacts } from "@/lib/pricing/preflight";
import { CONVERTED_CURRENCIES, countryFromZone, currencyOf, isCountry } from "@/lib/pricing/regions";
import { catalogueSchema, firstIssue, fromSeed, priceKey, type Catalogue, type Product } from "@/lib/pricing/schema";
import { VALUE_LABELS } from "@/lib/pricing/value-labels";
import { plansView } from "@/lib/pricing/view";

const base = () => fromSeed(seed);
const get = (c: Catalogue, id = "education"): Product => c.products.find((p) => p.id === id)!;
const pro = (c: Catalogue, id = "education") => get(c, id).plans.find((x) => x.id === "pro")!;
const withChange = (f: (c: Catalogue) => void) => { const c = base(); f(c); return c; };
const problem = (f: (c: Catalogue) => void): string => { const c = withChange(f); const r = catalogueSchema.safeParse(c); return r.success ? "ok" : firstIssue(r.error, c); };
const RATES = new Map([["INR", 95], ["SAR", 3.75], ["EUR", 0.85], ["JPY", 150], ["KWD", 0.307], ["PKR", 280], ["IDR", 18500]]);
const see = (c: Catalogue, region: string, lang: "en" | "ar" = "en", draft = true) => plansView(c, { region, lang, rates: RATES, draft });
const OFFER = { id: "spring", label: { en: "Spring", ar: "الربيع" }, start: "2026-01-01T00:00", end: "2026-02-01T00:00", countries: "all" as const, percent: 20, price: null };

describe("the starting plans", () => {
  it("pass every rule, with whole minor units and a year of 10 months", () => {
    const c = base();
    expect(pro(c).price).toEqual({ usd: { month: 699, year: 6990 }, egp: { month: 34900, year: 349000 } });
    for (const p of c.products) for (const x of p.plans) for (const m of [x.price.usd, x.price.egp]) if (m) expect(m.year, `${p.id}.${x.id}`).toBe(m.month * 10);
    expect(c.products.every((p) => !p.pricesPublic)).toBe(true);
  });
  it("the file holds no local price except USD and EGP", () => {
    expect(readFileSync(join(__dirname, "../data/pricing-seed.json"), "utf8")).not.toMatch(/INR|referenceLocalPrices/);
  });
});

describe("one bad case for each rule", () => {
  it.each<[string, (c: Catalogue) => void, RegExp]>([
    ["no USD price", (c) => { pro(c).price.usd = null; }, /education\.plans\.pro\.price\.usd.*USD/],
    ["no EGP price while sold in Egypt", (c) => { pro(c).price.egp = null; }, /EGP/],
    ["negative price", (c) => { pro(c).price.usd!.month = -1; }, /price/],
    ["part of a cent", (c) => { pro(c).price.usd!.month = 699.5; }, /price/],
    ["year above 12 months", (c) => { pro(c).price.usd!.year = 699 * 13; }, /12 months/],
    ["bad id", (c) => { pro(c).id = "Pro Plan"; }, /small letters/],
    ["two plans with one id", (c) => { get(c).plans[0].id = "pro"; }, /same id/],
    ["missing Arabic", (c) => { pro(c).name.ar = " "; }, /name\.ar/],
    ["angle brackets", (c) => { pro(c).summary.en = "<b>x</b>"; }, /Angle/],
    ["outside link", (c) => { get(c).pricingUrl = "https://example.com/pricing"; }, /usamif/],
    ["unknown country", (c) => { pro(c).countries = ["ZZ"]; }, /country/i],
    ["unknown value code", (c) => { get(c).features[0].values.pro = "lots"; }, /values/],
    ["value for a plan that is not there", (c) => { get(c).features[0].values.gold = true; }, /does not exist/],
    ["live without proof", (c) => { get(c).features[0].status = "live"; get(c).features[0].evidence = "trust me"; }, /proof/],
    ["offer that ends before it starts", (c) => { pro(c).offer = { ...OFFER, end: "2025-01-01T00:00" }; }, /end after/],
    ["offer with no end", (c) => { pro(c).offer = { ...OFFER, end: "" }; }, /offer/],
    ["offer with percent and price", (c) => { pro(c).offer = { ...OFFER, price: pro(c).price }; }, /not both/],
    ["top-up shown with no price", (c) => { c.topUp = { ...c.topUp, visible: true, usd: null, egp: null }; }, /top-up/],
  ])("%s", (_n, f, message) => { expect(problem(f)).toMatch(message); });
  it("every code in the seed has a label in both languages", () => {
    for (const v of Object.values(VALUE_LABELS)) { expect(v.en).toBeTruthy(); expect(v.ar).toMatch(/[\u0600-\u06FF]/); }
  });
});

describe("rules between two copies", () => {
  it("a list of changes names the plan and both amounts", () => {
    const c = withChange((x) => { pro(x).price.usd!.month = 799; get(x).features.find((f) => f.id === "active-courses")!.values.pro = 3; });
    expect(changes(base(), c)).toEqual(["education.pro.usd.month 6.99 -> 7.99", "education.active-courses.values.pro 2 -> 3"]);
    expect(changes(base(), base())).toEqual([]);
    expect(summary(["a".repeat(30), "b".repeat(30)], 40)).toMatch(/and 1 more$/);
  });
  it("published items are hidden, not deleted", () => {
    expect(removedId(base(), withChange((c) => { get(c).plans.pop(); }))).toBe("education.max");
    expect(removedId(null, withChange((c) => { get(c).plans.pop(); }))).toBeNull();
  });
  it("held rows, public prices and the policy tick need a Super Admin", () => {
    const held = base().products.flatMap((p) => p.features.filter((f) => f.status === "hold").map((f) => [p.id, f.id] as const))[0];
    expect(needsOwner(base(), withChange((c) => { const f = get(c, held[0]).features.find((x) => x.id === held[1])!; f.status = "live"; f.evidence = "/docs/x"; }))).toBe(held.join("."));
    expect(needsOwner(base(), withChange((c) => { get(c).pricesPublic = true; }))).toBe("education.pricesPublic");
    expect(needsOwner(base(), withChange((c) => { c.policyChecked = true; }))).toBe("policyChecked");
    expect(needsOwner(base(), withChange((c) => { pro(c).price.usd!.month = 799; }))).toBeNull();
  });
  it("an ended offer does not start again with the same id", () => {
    const now = Date.parse("2026-06-01T00:00:00Z");
    const live = withUsedOffers(null, withChange((c) => { pro(c).offer = OFFER; }));
    expect(live.usedOffers).toEqual(["spring"]);
    expect(restartedOffer(live, withChange((c) => { pro(c).offer = { ...OFFER, end: "2026-12-01T00:00" }; }), now)).toBe("spring");
    const removed = withUsedOffers(live, base());
    expect(restartedOffer(removed, withChange((c) => { pro(c).offer = { ...OFFER, end: "2026-12-01T00:00" }; }), now)).toBe("spring");
    expect(restartedOffer(live, live, now)).toBeNull();
  });
});

describe("warnings", () => {
  const codes = (f: (c: Catalogue) => void, egp: number | null = null) => checks(withChange(f), egp).map((w) => `${w.code}:${w.product}.${w.plan}`);
  it.each<[string, (c: Catalogue) => void, string, number | null]>([
    ["higher plan not dearer", (c) => { pro(c).price.usd = { month: 1300, year: 13000 }; }, "price_not_higher:education.max", null],
    ["smaller limit", (c) => { get(c).features.find((f) => f.id === "active-courses")!.values.max = 1; }, "limit_smaller:education.max", null],
    ["bundle not cheaper", (c) => { pro(c, "all").price.usd = { month: 9000, year: 90000 }; }, "bundle_not_cheaper:all.pro", null],
    ["year above 12 months", (c) => { pro(c).price.usd!.year = 9000; }, "annual_high:education.pro", null],
    ["year below 8 months", (c) => { pro(c).price.usd!.year = 5000; }, "annual_low:education.pro", null],
    ["EGP far below USD", (c) => { pro(c).price.egp = { month: 10000, year: 100000 }; }, "egp_low:education.pro", 54],
  ])("%s", (_n, f, code, egp) => { expect(codes(f, egp)).toContain(code); });
});

describe("currency", () => {
  it.each([[999, 95, "INR", 950], [299, 95, "INR", 285], [999, 280, "PKR", 2800], [999, 18500, "IDR", 185000], [1899, 3.75, "SAR", 71], [199, 0.307, "KWD", 0.61], [999, 150, "JPY", 1500]] as const)("%i cents at %f %s shows %f", (usd, rate, cur, shown) => {
    expect(convertFromUsd(usd, rate, cur)).toBe(shown);
  });
  it("never moves more than 1%, over many prices and rates", () => {
    for (let usd = 100; usd < 6000; usd += 37) for (const [cur, rate] of [...RATES, ["NGN", 1550], ["BHD", 0.376]] as const) {
      const exact = (usd / 100) * rate;
      const allowed = Math.max(exact * MAX_DRIFT, 0.5 * 10 ** -(DECIMALS[cur] ?? 2)) + 1e-9;
      expect(Math.abs(convertFromUsd(usd, rate, cur) - exact), `${usd} ${cur}`).toBeLessThanOrEqual(allowed);
    }
  });
  it("refuses EGP, a bad rate and part of a cent", () => {
    expect(() => convertFromUsd(999, 54, "EGP")).toThrow(/EGP/);
    expect(() => convertFromUsd(999, 0, "INR")).toThrow();
    expect(() => convertFromUsd(9.99, 95, "INR")).toThrow();
    expect(CONVERTED_CURRENCIES).not.toContain("EGP");
  });
  it("there is one conversion function, and only the view calls it", () => {
    const dir = join(__dirname, "../lib/pricing");
    const users = readdirSync(dir).filter((f) => /convertFromUsd\(/.test(readFileSync(join(dir, f), "utf8")));
    expect(users.sort()).toEqual(["convert.ts", "view.ts"]);
    expect(readdirSync(dir).filter((f) => /function convert/.test(readFileSync(join(dir, f), "utf8")))).toEqual(["convert.ts"]);
  });
  const month = (c: Catalogue, r: string) => see(c, r).products.find((p) => p.id === "education")!.plans.find((x) => x.id === "pro")!.price!.month;
  it("Egypt has its own price; others convert from USD and say what is charged", () => {
    expect(month(base(), "EG")).toEqual({ amount: 349, currency: "EGP", approximate: false });
    expect(month(base(), "IN")).toEqual({ amount: convertFromUsd(699, 95, "INR"), currency: "INR", approximate: true, chargedAs: { amount: 6.99, currency: "USD" } });
    expect(month(base(), "US")).toEqual({ amount: 6.99, currency: "USD", approximate: false });
  });
  it("a new EGP price moves no other currency; a new USD price moves all except EGP", () => {
    const egp = withChange((c) => { for (const p of c.products) for (const x of p.plans) if (x.price.egp) x.price.egp = { month: x.price.egp.month * 2, year: x.price.egp.year * 2 }; });
    const usd = withChange((c) => { pro(c).price.usd = { month: 999, year: 9990 }; });
    for (const r of ["IN", "SA", "DE", "JP", "KW", "US"]) {
      expect(see(egp, r).products).toEqual(see(base(), r).products);
      expect(month(usd, r)).not.toEqual(month(base(), r));
    }
    expect(month(usd, "EG")).toEqual(month(base(), "EG"));
  });
  it("no rate means USD, never an empty price", () => {
    const v = plansView(base(), { region: "IN", lang: "en", rates: new Map(), draft: true });
    expect(v.currency).toBe("USD");
    for (const p of v.products) for (const x of p.plans) expect(x.price!.month.currency).toBe("USD");
  });
  it("Plus shows only in its six countries", () => {
    const has = (r: string) => see(base(), r).products.find((p) => p.id === "education")!.plans.some((x) => x.id === "plus");
    expect([has("IN"), has("EG"), has("DE")]).toEqual([true, false, false]);
  });
  it("countries and the first guess", () => {
    expect([currencyOf("SA"), currencyOf("DE"), currencyOf("ZZ")]).toEqual(["SAR", "EUR", "USD"]);
    expect([countryFromZone("Africa/Cairo"), countryFromZone("Mars/Base"), countryFromZone(undefined)]).toEqual(["EG", null, null]);
    expect([isCountry("EG"), isCountry("eg"), isCountry("ZZ")]).toEqual([true, false, false]);
  });
});

describe("tax and offers", () => {
  it("a rate shows only after it was checked; Egypt always says the tax is inside", () => {
    expect(see(base(), "IN").tax).toEqual({ included: false, ratePercent: null });
    expect(see(base(), "EG").tax).toEqual({ included: true, ratePercent: null });
    const c = withChange((x) => { for (const t of x.taxes) t.verifiedOn = "2026-12-01"; });
    expect(see(c, "IN").tax.ratePercent).toBeGreaterThan(0);
    expect(see(c, "EG").tax).toEqual({ included: true, ratePercent: 14 });
  });
  it("an offer shows the old price, and stops by itself in Cairo time", () => {
    const c = withChange((x) => { pro(x).offer = OFFER; });
    const at = (iso: string) => plansView(c, { region: "US", lang: "en", rates: RATES, draft: true, now: Date.parse(iso) }).products.find((p) => p.id === "education")!.plans.find((x) => x.id === "pro")!;
    expect(at("2026-01-15T00:00:00Z")).toMatchObject({ price: { month: { amount: 5.59 } }, before: { month: { amount: 6.99 } }, offer: { label: "Spring", endsAt: "2026-01-31T22:00:00.000Z" } });
    expect(at("2026-01-31T22:00:00Z")).toMatchObject({ price: { month: { amount: 6.99 } }, before: null, offer: null });
  });
});

describe("what the public may see", () => {
  it("nothing while prices are off, and never a waiting or held row, a hidden plan or a proof note", () => {
    expect(see(base(), "EG", "en", false).products).toEqual([]);
    const c = withChange((x) => { get(x).pricesPublic = true; get(x).plans.find((y) => y.id === "max")!.visible = false; });
    const v = see(c, "EG", "en", false);
    expect(v.products.map((p) => p.id)).toEqual(["education"]);
    expect(v.products[0].plans.map((x) => x.id)).toEqual(["pro"]);
    const live = get(c).features.filter((f) => f.status === "live").map((f) => f.id);
    expect(v.products[0].features.map((f) => f.id)).toEqual(live);
    expect(JSON.stringify(v)).not.toMatch(/evidence|confirm|Needs|status|\/docs\//i);
  });
});

describe("before prices show", () => {
  const facts = { ratesFresh: true, buttonWorks: { education: true } };
  const ready = () => withChange((c) => {
    const p = get(c);
    p.pricesPublic = true; c.policyChecked = true;
    for (const f of p.features) if (f.status === "confirm") { f.status = "live"; f.evidence = "/docs/education/courses"; }
    p.siteCheck = { url: "https://edu.usamif.com/pricing", key: priceKey(p) };
  });
  const lines = (c: Catalogue, f: PreflightFacts = facts) => preflight(c, get(c), f).filter((l) => !l.ok).map((l) => l.id);
  it("each line can stop it", () => {
    expect(lines(ready())).toEqual([]);
    expect(lines(ready(), { ratesFresh: false, buttonWorks: {} })).toEqual(["rates", "button"]);
    expect(lines(base())).toEqual(expect.arrayContaining(["features", "site", "policy"]));
    const c = ready(); pro(c).price.usd!.month = 799;
    expect(lines(c)).toEqual(["site"]);
  });
  it("a product that is already public may change its price at once, but not lose its policy", () => {
    const c = ready(); pro(c).price.usd!.month = 799;
    expect(blocking(c, null, facts)).toEqual([{ product: "education", line: "site" }]);
    expect(blocking(c, ready(), facts)).toEqual([]);
    c.policyChecked = false;
    expect(blocking(c, ready(), facts)).toEqual([{ product: "education", line: "policy" }]);
  });
});
