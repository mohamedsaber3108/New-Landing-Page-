// LM-NF-01: product hand-off links carry only fixed codes (from, lang, goal),
// stay on the product's own host, and never carry typed text or personal data.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { products } from "@/data/products";
import { HANDOFF_GOALS, handoffUrl } from "@/lib/handoff";
import { USAMSite } from "@/components/usam-site";

describe("goal hand-off links (LM-NF-01)", () => {
  it("every product: same host, from=usam, lang, and a fixed goal code only", () => {
    for (const p of products) {
      for (const lang of ["en", "ar"] as const) {
        const u = new URL(handoffUrl(p.id, { lang, goal: true }));
        expect(u.hostname).toBe(new URL(p.domain).hostname);
        expect([...u.searchParams.keys()].sort()).toEqual(["from", "goal", "lang"]);
        expect(u.searchParams.get("from")).toBe("usam");
        expect(u.searchParams.get("lang")).toBe(lang);
        expect(u.searchParams.get("goal")).toBe(HANDOFF_GOALS[p.id]);
      }
      const plain = new URL(handoffUrl(p.id, { lang: "en" }));
      expect(plain.searchParams.has("goal")).toBe(false);
    }
  });

  it("goal codes are short fixed slugs (no free text)", () => {
    for (const g of Object.values(HANDOFF_GOALS)) expect(g).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(new Set(Object.values(HANDOFF_GOALS)).size).toBe(products.length);
  });

  it("an unknown product id falls back to the portal root", () => {
    expect(handoffUrl("nope" as never, { lang: "en" })).toBe("/");
  });

  it("the home page links carry the hand-off, and no level or hours are invented", () => {
    for (const locale of ["en", "ar"] as const) {
      const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }));
      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&")).filter((h) => h.includes("from=usam&lang="));
      expect(hrefs.length).toBeGreaterThan(0);
      for (const h of hrefs) {
        const u = new URL(h);
        expect(u.searchParams.get("lang")).toBe(locale);
        expect(u.searchParams.has("level")).toBe(false);
        expect(u.searchParams.has("hours")).toBe(false);
      }
    }
  });
});
