// The public pricing page: every number comes from the catalogue, products that are still off keep their plain card,
// and the "which plan" answer follows the written rules.
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import seed from "@/data/pricing-seed.json";
import { PublicPlans } from "@/components/pricing/public-plans";
import { parseLeadInput } from "@/lib/api/leads";
import { pricingCopy } from "@/lib/copy/pricing";
import { planUrl } from "@/lib/packages";
import { matchPlan } from "@/lib/pricing/match";
import { fromSeed, type Catalogue } from "@/lib/pricing/schema";
import { plansView, type Rates } from "@/lib/pricing/view";
import { plansLd } from "@/lib/seo/json-ld";

vi.mock("cloudflare:workers", () => ({ env: {} }));

const NONE: Rates = new Map();
function catalogue(publicIds: string[], change: (c: Catalogue) => void = () => {}): Catalogue {
  const c = fromSeed(seed);
  for (const p of c.products) { p.pricesPublic = publicIds.includes(p.id); for (const f of p.features) f.status = "live"; }
  change(c);
  return c;
}
const ALL = ["all", "education", "career", "freelancing", "languages", "communities", "kids"];
const view = (c: Catalogue, region = "EG", lang: "en" | "ar" = "en", rates = NONE) => plansView(c, { region, lang, rates });
function page(c: Catalogue, o: { region?: string; product?: string; interval?: "month" | "year"; locale?: "en" | "ar"; rates?: Rates } = {}) {
  const { region = "EG", product = null, interval = "month", locale = "en", rates } = o;
  return renderToStaticMarkup(createElement(PublicPlans, { locale, first: { views: { en: view(c, region, "en", rates), ar: view(c, region, "ar", rates) }, product, interval, chosen: true } }));
}
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\u00a0/g, " ").replace(/\s+/g, " ");

describe("public pricing page", () => {
  it("one public product: its prices show, and the other five keep the plain card", () => {
    const html = page(catalogue(["education"]));
    expect(html).toContain('data-product="education"');
    expect(text(html)).toMatch(/EGP 349\b/);
    expect(html.match(/data-package="/g)).toHaveLength(5);
    expect(html).not.toContain('data-package="education"');
  });

  it("a limit changed in the catalogue from 2 to 3 shows on the page", () => {
    const row = (n: number) => text(page(catalogue(["education"], (c) => { c.products.find((p) => p.id === "education")!.features.find((f) => f.id === "active-courses")!.values.pro = n; }), { product: "education" }));
    expect(row(2)).toContain("Courses in progress at once: 2");
    expect(row(3)).toContain("Courses in progress at once: 3");
  });

  it("the bundle shows the computed sum, as plain text and only when all five are public", () => {
    expect(text(page(catalogue(ALL), { region: "US", product: "all" }))).toContain("Separately: $20.95");
    expect(page(catalogue(ALL), { region: "US", product: "all" })).not.toMatch(/<s>/);
    expect(text(page(catalogue(["all", "education"]), { region: "US", product: "all" }))).not.toContain("Separately");
  });

  it("Egypt sees a computed price per day for the bundle, next to the monthly price", () => {
    const t = text(page(catalogue(ALL), { product: "all" }));
    expect(t).toMatch(/EGP 499\b/);
    expect(t).toMatch(/About EGP 17 a day/);
  });

  it("another currency comes from USD, says about, and names the dollar amount", () => {
    const t = text(page(catalogue(["education"]), { region: "IN", rates: new Map([["INR", 80]]) }));
    expect(t).toMatch(/About ₹/);
    expect(t).toContain("You pay $6.99.");
    expect(t).toContain("Rates By Exchange Rate API");
  });

  it("no rate: USD with no error text", () => {
    const t = text(page(catalogue(["education"]), { region: "IN" }));
    expect(t).toContain("$6.99");
    expect(t).not.toContain("About");
  });

  it("a plan that is not sold in the country is absent", () => {
    expect(page(catalogue(["education"]))).not.toContain('data-plan="plus"');
  });

  it("an active offer shows both prices, its label and its end date", () => {
    const c = catalogue(["education"], (x) => { x.products.find((p) => p.id === "education")!.plans.find((p) => p.id === "pro")!.offer = { id: "spring", label: { en: "Spring offer", ar: "عرض الربيع" }, start: "2020-01-01T00:00", end: "2099-05-01T00:00", countries: "all", percent: 50, price: null }; });
    const html = page(c, { region: "US" });
    expect(text(html)).toContain("Spring offer");
    expect(html).toMatch(/<s><bdi>\$6\.99/);
    expect(text(html)).toContain("2099");
  });

  it("Arabic has the same plans and no English sentence", () => {
    const t = text(page(catalogue(["education"]), { locale: "ar" }));
    expect(t).toContain(pricingCopy.ar.compare);
    expect(t).not.toMatch(/Choose|Compare|Monthly/);
  });

  it("structured data has only public prices, in the charged currency", () => {
    const ld = JSON.stringify(plansLd(view(catalogue(["education"]), "IN", "en", new Map([["INR", 80]]))));
    expect(ld).toContain('"priceCurrency":"USD"');
    expect(ld).not.toMatch(/INR|rating|Career/i);
    expect(plansLd(view(catalogue([]), "US"))).toEqual([]);
  });
});

describe("which plan fits", () => {
  const products = view(catalogue(ALL), "US").products;
  const pick = (product: string, goals: "one" | "same" | "many", time: "light" | "regular", from = products) => { const m = matchPlan(from, { product, goals, time }); return m && `${m.product.id}/${m.plan.id}`; };
  it.each([
    ["career", "one", "light", "career/free"], ["career", "one", "regular", "career/pro"], ["education", "one", "light", "education/pro"],
    ["education", "many", "regular", "all/pro"], ["education", "same", "regular", "education/max"], ["communities", "same", "regular", "communities/pro"],
    ["kids", "many", "regular", "kids/pro"], ["kids", "one", "light", "kids/pro"],
  ] as const)("%s, %s, %s -> %s", (p, g, t, want) => expect(pick(p, g, t)).toBe(want));
  it("never answers with the bundle for one product", () => {
    for (const p of ALL.slice(1)) for (const t of ["light", "regular"] as const) for (const g of ["one", "same"] as const) expect(pick(p, g, t)).not.toMatch(/^all/);
  });
  it("does not offer the bundle when it saves nothing or when a product is not public", () => {
    const dear = view(catalogue(ALL, (c) => { c.products[0].plans.find((x) => x.id === "pro")!.price.usd = { month: 9900, year: 99000 }; }), "US").products;
    expect(pick("education", "many", "regular", dear)).toBe("education/pro");
    expect(pick("education", "many", "regular", view(catalogue(["all", "education"]), "US").products)).toBe("education/pro");
  });
  it("names a cheaper or free choice when there is one", () => {
    expect(matchPlan(products, { product: "career", goals: "one", time: "regular" })?.cheaper?.id).toBe("free");
    expect(matchPlan(products, { product: "career", goals: "one", time: "light" })?.cheaper).toBeNull();
  });
});

describe("plan request and plan link", () => {
  const body = { kind: "plan-request", name: "Sara Ali", email: "Sara@Example.org", product: "ecosystem", plan: "pro", interval: "year", country: "EG", locale: "ar" };
  it("keeps the plan, the interval and the country", () => {
    const r = parseLeadInput(body);
    expect(r.success && r.data.message).toBe("Plan request: ecosystem / pro, annual, EG");
    expect(r.success && r.data.structured?.country).toBe("EG");
  });
  it("refuses free text in the plan and an unknown interval", () => {
    expect(parseLeadInput({ ...body, plan: "<b>x</b>" }).success).toBe(false);
    expect(parseLeadInput({ ...body, interval: "week" }).success).toBe(false);
  });
  it("opens only a usamif.com page", () => {
    expect(planUrl("https://edu.usamif.com/pricing", { plan: "pro", interval: "year", lang: "ar" })).toBe("https://edu.usamif.com/pricing?package=pro&interval=year&lang=ar&from=usam");
    expect(planUrl("https://evil.example/pricing", { plan: "pro", interval: "year", lang: "ar" })).toBeNull();
    expect(planUrl(null, { plan: "pro", interval: "year", lang: "ar" })).toBeNull();
  });
});
