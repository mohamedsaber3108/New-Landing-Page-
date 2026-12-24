// Landing upgrade, phase 2: longer inner pages, one next step, one FAQ source, search over products, Docs and pages.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { homeFaq } from "@/components/research-landing";
import { searchDocs, searchPages } from "@/components/explore-search";
import { searchPublic } from "@/lib/api/content";
import { products, routes } from "@/data/products";
import { siteCopy } from "@/lib/copy";
import { RICH_SLUGS, nextSteps, richPages, richView } from "@/lib/copy/rich";
import { CONTENT_KEYS, validateValues } from "@/lib/content/registry";
import { allPages, docsTree } from "@/lib/docs/nav";
import type { PublicOverrides } from "@/lib/content/apply";

const page = (slug: string | null, locale: "en" | "ar", extra: { faq?: Record<string, { title: string; body: string }[]>; overrides?: PublicOverrides } = {}) => {
  const h = renderToStaticMarkup(createElement(USAMSite, { ...(slug ? { kind: "info" as const, slug } : {}), initialLocale: locale, ...extra }));
  return h.slice(h.indexOf("<main"), h.indexOf("</main>"));
};
const docs = new Set(allPages(docsTree("en")).map((p) => `/docs/${p.slug}`));

describe("next steps (2.1)", () => {
  it("every page has one action and links that exist, with at least one Docs article", () => {
    for (const [slug, n] of Object.entries(nextSteps)) {
      expect(routes[slug], slug).toBeTruthy();
      expect(n.links.length, slug).toBeLessThanOrEqual(3);
      expect(n.links.some((l) => l.href.startsWith("/docs/")), slug).toBe(true);
      for (const l of n.links) expect(l.href.startsWith("/docs/") ? docs.has(l.href) : Object.hasOwn(routes, l.href.slice(1)), `${slug} ${l.href}`).toBe(true);
      expect(page(slug, "en").match(/class="page-help next-steps"/g), slug).toHaveLength(1);
    }
  });
  it("links inside the pages exist", () => {
    for (const s of RICH_SLUGS) for (const x of richPages[s].flatMap((b) => b.items)) if (x.link) expect(x.link.href.startsWith("/docs/") ? docs.has(x.link.href) : Object.hasOwn(routes, x.link.href.slice(1)), x.link.href).toBe(true);
  });
  it("the product cards show on /explore only, the table on /ecosystem only", () => {
    for (const slug of Object.keys(nextSteps)) {
      expect(page(slug, "en").includes("page-product-grid"), slug).toBe(slug === "explore");
      expect(page(slug, "ar").includes("ecosystem-table"), slug).toBe(slug === "ecosystem");
    }
    expect(page("ecosystem", "en").match(/<tr>/g)).toHaveLength(products.length + 1);
  });
});

describe("page text", () => {
  it.each(RICH_SLUGS)("/%s: every part has EN and AR text and is on the page", (slug) => {
    for (const l of ["en", "ar"] as const) {
      const html = page(slug, l);
      for (const b of richView(slug, l)) for (const x of b.items) {
        expect(x.title && x.body, x.id).toBeTruthy();
        expect(html, x.id).toContain(x.title.replace(/'/g, "&#x27;").replace(/"/g, "&quot;"));
      }
    }
  });
  it("admin can edit each page, the built-in text is valid, and published text shows (2.11)", () => {
    for (const slug of RICH_SLUGS) {
      const def = CONTENT_KEYS.find((k) => k.key === `page_${slug}`)!;
      expect(new Set(def.fields.map((x) => x.name)).size, slug).toBe(def.fields.length);
      for (const l of ["en", "ar"] as const) expect(validateValues(def, def.builtIn(l)), slug).toBeNull();
    }
    const o: PublicOverrides = { pages: { about: { en: { title: "NEW TITLE", mission_body: "NEW MISSION" } } } };
    const html = page("about", "en", { overrides: o });
    expect(html).toContain("NEW TITLE");
    expect(html).toContain("NEW MISSION");
    expect(html).toContain("What is USAM?");
    expect(page("about", "ar", { overrides: o })).not.toContain("NEW");
  });
  it("the sample report is marked as an example in both languages", () => {
    expect(page("kids", "en")).toMatch(/<figcaption>Example<\/figcaption>/);
    expect(page("kids", "ar")).toMatch(/<figcaption>مثال<\/figcaption>/);
  });
});

describe("questions (2.9)", () => {
  it("16 questions under four headings; home shows five of them", () => {
    for (const l of ["en", "ar"] as const) {
      const { faq, faqGroups } = siteCopy[l].page;
      expect(faq).toHaveLength(16);
      expect(faqGroups.reduce((n, g) => n + g.count, 0)).toBe(16);
      expect(homeFaq(faq)).toHaveLength(5);
      const home = page(null, l), html = page("faq", l);
      for (const g of faqGroups) expect(html).toContain(`<h2>${g.title}</h2>`);
      for (const q of homeFaq(faq)) expect(home).toContain(q.title);
    }
  });
  it("a shorter list that the owner published before still shows, on both pages", () => {
    const mine = { en: [1, 2, 3, 4, 5, 6].map((n) => ({ title: `OLD ${n}`, body: "b" })) };
    expect(page("faq", "en", { faq: mine }).match(/OLD \d/g)).toHaveLength(6);
    expect(page(null, "en", { faq: mine }).match(/OLD \d/g)).toHaveLength(5);
  });
});

describe("one search (2.10)", () => {
  beforeAll(() => { vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`, "utf8"))); });
  afterAll(() => { vi.unstubAllGlobals(); });
  const first = async (q: string, l: "en" | "ar") => {
    if (searchPublic({ q, locale: l }).items.length) return "products";
    if ((await searchDocs(q, l)).length) return "docs";
    return searchPages(q, l).length ? "page" : "none";
  };
  it.each([
    ["coding", "en", "products"], ["jobs", "en", "products"], ["certificate", "en", "products"], ["speaking", "en", "products"], ["talent", "en", "products"],
    ["milestone", "en", "docs"], ["refund", "en", "docs"], ["api key", "en", "docs"], ["glossary", "en", "docs"], ["cookie", "en", "docs"], ["python", "en", "none"],
    ["برمجة", "ar", "products"], ["وظائف", "ar", "products"], ["شهادة", "ar", "products"], ["لغات", "ar", "products"], ["مجتمع", "ar", "products"],
    ["استرداد", "ar", "docs"], ["ولي الأمر", "ar", "docs"], ["المصطلحات", "ar", "docs"], ["بايثون", "ar", "none"],
  ] as const)("%s (%s): %s first", async (q, l, want) => expect(await first(q, l)).toBe(want));
  it("a search for certificate also finds Docs, and pages are found by name", async () => {
    expect((await searchDocs("certificate", "en")).length).toBeGreaterThan(0);
    expect(searchPages("parents", "en").map((p) => p.href)).toContain("/kids");
    expect(searchPages("الأسعار", "ar").map((p) => p.href)).toContain("/pricing");
  });
});
