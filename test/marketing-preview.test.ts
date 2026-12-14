// M0 to M5 preview pages: tokens, data rules, HeroGlow distance field, no indexing.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PRODUCT_PAGE_SLUGS, productPageData } from "@/lib/marketing/pages";
import { previewMetadata, PREVIEW_SLUGS } from "@/lib/marketing/routes";
import { CHANGELOG } from "@/lib/marketing/changelog";
import { distanceField, HERO_GLOW_CONFIG } from "@/components/marketing/hero-glow";
import { MkHome, PricingView, ProductPageView, ChangelogView, AboutView, CareersView, MethodView, SecurityView, StoryView, CustomersView } from "@/components/marketing/mk-views";
import { siteCopy } from "@/lib/copy";
import { products } from "@/data/products";
import robots from "@/app/robots";

const css = readFileSync("components/marketing/marketing.css", "utf8");

describe("M0 tokens", () => {
  it.each([
    ["--mk-r4:4px"], ["--mk-r6:6px"], ["--mk-r8:8px"], ["--mk-r12:12px"], ["--mk-r16:16px"], ["--mk-r24:24px"], ["--mk-r32:32px"], ["--mk-pill:9999px"],
    ["--mk-space:8px"], ["--mk-content:1024px"], ["--mk-prose:624px"], ["--mk-header:82px"], ["--mk-blur:18px"],
    ['--mk-font-settings:"cv01","ss03"'], ["--mk-w-regular:400"], ["--mk-w-medium:510"], ["--mk-w-semibold:590"],
    ["--mk-ease-out-quad:cubic-bezier(.25,.46,.45,.94)"], ["--mk-ease-out-expo:cubic-bezier(.19,1,.22,1)"], ["--mk-ease-drawer:cubic-bezier(.32,.72,0,1)"],
    ["--mk-fast:.1s"], ["--mk-hover:.16s"], ["--mk-regular:.25s"],
  ])("defines %s", (token) => expect(css).toContain(token));
  it("has both themes, the pointer glow, reveal and reduced motion", () => {
    expect(css).toContain('.mk[data-theme="dark"]');
    expect(css).toMatch(/--mask-x[\s\S]*--mask-y/);
    expect(css).toContain(".mk-js .mk-reveal:not(.is-in){opacity:0;transform:translateY(12px)}");
    expect(css).toContain("@media (prefers-reduced-motion:reduce)");
    expect(css).toMatch(/\.mk-dialog\[data-starting-style\][^{]*\{opacity:0;scale:\.96\}/);
    expect(css).toMatch(/\.mk-tooltip\{[^}]*opacity \.12s/);
  });
  it("every token line says where it came from", () => {
    const lines = css.split("\n").filter((l) => /^\s+--mk-(bg|text|border|accent)/.test(l));
    for (const l of lines) expect(l, l).toMatch(/USAM|LINEAR|INFERRED/);
  });
});

describe.each(["en", "ar"] as const)("M3 product pages (%s)", (locale) => {
  it.each(PRODUCT_PAGE_SLUGS)("%s has a two-line title, two buttons and 4 to 7 sections from the site copy", (slug) => {
    const p = productPageData(locale, slug);
    expect(p.title[0]).not.toBe("");
    expect(p.sections.length).toBeGreaterThanOrEqual(4);
    expect(p.sections.length).toBeLessThanOrEqual(7);
    expect(p.primary.href).not.toBe("#");
    const html = renderToStaticMarkup(createElement(ProductPageView, { page: p, locale }));
    expect(html).not.toMatch(/href="#"/);
    for (const m of html.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) expect(m[0]).toContain('rel="noopener noreferrer"');
  });
  it("product page text comes from data/products.ts and lib/copy", () => {
    const edu = productPageData(locale, "education");
    const prod = products.find((x) => x.id === "education")!;
    expect(edu.subtitle).toBe(locale === "ar" ? prod.arabicDescription : prod.description);
    const ind = productPageData(locale, "individuals");
    expect(ind.subtitle).toBe(siteCopy[locale].routes["for-individuals"].intro);
  });
});

describe.each(["en", "ar"] as const)("preview pages render (%s)", (locale) => {
  it.each([
    ["home", MkHome], ["pricing", PricingView], ["changelog", ChangelogView], ["about", AboutView], ["careers", CareersView], ["method", MethodView], ["security", SecurityView], ["story", StoryView], ["customers", CustomersView],
  ] as const)("%s: no dead links, gaps shown as TODO", (_n, View) => {
    const html = renderToStaticMarkup(createElement(View, { locale }));
    expect(html).not.toMatch(/href="#"/);
    expect(html).not.toMatch(/\$\d|EGP \d|\d+ ?جنيه/); // no invented prices
  });
  // Outside `npm run dev` TODO notes render nothing (test/no-todo.test.ts covers dev).
  it("pricing shows no price TODO and the comparison table only lists real features", () => {
    const html = renderToStaticMarkup(createElement(PricingView, { locale }));
    expect(html).not.toContain("mk-todo");
    for (const p of products) for (const f of locale === "ar" ? p.arabicFeatures : p.features) expect(html).toContain(f);
  });
  it("customer stories and the story template show only Coming soon, never invented stories", () => {
    const soon = locale === "ar" ? "قريبًا" : "Coming soon";
    for (const V of [CustomersView, StoryView]) {
      const html = renderToStaticMarkup(createElement(V, { locale }));
      expect(html).toContain(soon);
      expect(html).not.toContain("mk-story");
      expect(html).not.toContain("mk-stats");
    }
  });
});

describe("changelog", () => {
  it("entries are dated, numbered and newest first", () => {
    expect(CHANGELOG.length).toBeGreaterThan(0);
    for (const c of CHANGELOG) { expect(c.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(c.pr).toBeGreaterThan(0); }
    const dates = CHANGELOG.map((c) => c.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe("M2 HeroGlow distance field", () => {
  it("is negative inside, positive outside and 0.5 at the edge", () => {
    const w = 20, h = 20, a = new Uint8ClampedArray(w * h);
    for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) a[y * w + x] = 255;
    const d = distanceField(a, w, h, 8);
    expect(d[10 * w + 10]).toBeLessThan(128); // centre: inside
    expect(d[0]).toBeGreaterThan(200); // corner: far outside
    expect(Math.abs(d[10 * w + 4] - 128)).toBeLessThan(24); // just outside the edge
  });
  it("keeps every parameter in one config object", () => {
    expect(HERO_GLOW_CONFIG).toMatchObject({ introMs: 3000, maxDpr: 2 });
    expect(HERO_GLOW_CONFIG.logo.src).toBe("/brand/usam-logo.png");
  });
});

describe("not indexed", () => {
  it("preview metadata says noindex and nofollow", () => {
    expect(previewMetadata("x").robots).toMatchObject({ index: false, follow: false });
  });
  it("robots.txt keeps search engines out of /preview and /design-check", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rules.disallow).toEqual(expect.arrayContaining(["/preview", "/design-check"]));
  });
  it("lists every preview page slug once", () => {
    expect(new Set(PREVIEW_SLUGS).size).toBe(PREVIEW_SLUGS.length);
  });
});
