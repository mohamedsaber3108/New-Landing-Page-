// LM-NF-02: synonyms, honest alternatives. No fake data: every synonym can only find what is in data/products.ts.
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));

import { searchPublic } from "@/lib/api/content";
import { SYNONYM_GROUPS, normalizeSearch, synonymsFor } from "@/lib/search-synonyms";
import { ExploreEmptyNext, exploreAlternatives } from "@/components/explore-empty-next";

describe("normalizeSearch", () => {
  it("folds case, alef forms, taa marbuta, diacritics, tatweel and Arabic-Indic digits", () => {
    expect(normalizeSearch("  PyThon ")).toBe("python");
    expect(normalizeSearch("أحمد إبراهيم آمن")).toBe("احمد ابراهيم امن");
    expect(normalizeSearch("برمجة")).toBe(normalizeSearch("برمجه"));
    expect(normalizeSearch("مَدْرَسَة")).toBe("مدرسه");
    expect(normalizeSearch("برمـجة")).toBe("برمجه");
    expect(normalizeSearch("٢٠٢٤ ۱۲")).toBe("2024 12");
    expect(normalizeSearch("وظائف")).toBe(normalizeSearch("وظايف"));
  });
});

describe("synonym groups", () => {
  it("keep Arabic and English equal: every group has both", () => {
    for (const g of SYNONYM_GROUPS) {
      expect(g.en.length, g.en.join()).toBeGreaterThan(0);
      expect(g.ar.length, g.en.join()).toBeGreaterThan(0);
      for (const w of g.en) expect(w).toMatch(/^[a-z ]+$/i);
      for (const w of g.ar) expect(w).toMatch(/[\u0600-\u06FF]/);
    }
  });
  it("every term finds something real in both languages", () => {
    for (const g of SYNONYM_GROUPS) {
      for (const term of [...g.en, ...g.ar]) {
        for (const locale of ["en", "ar"] as const) {
          expect(searchPublic({ q: term, locale }).items.length, `${term} (${locale})`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("synonymsFor", () => {
  it("expands python to coding terms in both languages, without the query itself", () => {
    const s = synonymsFor("Python");
    expect(s).toContain("coding");
    expect(s).toContain(normalizeSearch("برمجة"));
    expect(s).not.toContain("python");
    expect(synonymsFor("بايثون")).toContain("coding");
  });
  it("returns nothing for empty or unknown text", () => {
    expect(synonymsFor("")).toEqual([]);
    expect(synonymsFor("zzqxwvkjh")).toEqual([]);
  });
});

describe("searchPublic with synonyms", () => {
  it("python finds the real Coding capability (no course mentions python; nearest honest match)", () => {
    const { items } = searchPublic({ q: "python", locale: "en" });
    expect(items.some((i) => i.title === "Coding" && i.productId === "kids")).toBe(true);
    expect(items.every((i) => !/python/i.test(i.title + i.summary))).toBe(true);
  });
  it("Arabic: بايثون finds البرمجة", () => {
    const { items } = searchPublic({ q: "بايثون", locale: "ar" });
    expect(items.some((i) => i.title === "البرمجة")).toBe(true);
  });
  it("a direct match still ranks above a synonym match", () => {
    const { items } = searchPublic({ q: "coding", locale: "en" });
    expect(items[0]?.title).toBe("Coding");
  });
  it("a nonsense query still finds nothing", () => {
    expect(searchPublic({ q: "zzqxwvkjh", locale: "en" }).items).toHaveLength(0);
    expect(searchPublic({ q: "zzqxwvkjh", locale: "ar" }).items).toHaveLength(0);
  });
});

describe("empty-state alternatives", () => {
  it("lists 3 real products with hand-off links in the page language", () => {
    const en = exploreAlternatives("en");
    expect(en).toHaveLength(3);
    for (const a of en) expect(a.href).toMatch(/^https:\/\/[a-z-]+\.usamif\.com\/\?from=usam&lang=en$/);
    expect(exploreAlternatives("ar")[0].label).toBe("يوزم للتعليم");
  });
  it("renders the links, the contact link and the guide button (EN)", () => {
    const html = renderToStaticMarkup(createElement(ExploreEmptyNext, { locale: "en", onGuide: () => {} }));
    expect(html.match(/class="product-link compact"/g)).toHaveLength(3);
    expect(html).toContain('href="/contact"');
    expect(html).toContain("Ask the USAM guide");
    expect(html).toContain("not live AI");
  });
  it("renders in Arabic with no English text", () => {
    const html = renderToStaticMarkup(createElement(ExploreEmptyNext, { locale: "ar", onGuide: () => {} }));
    expect(html).toContain("اسأل دليل يوزم");
    expect(html.replace(/<[^>]*>/g, "")).not.toMatch(/[A-Za-z]/);
  });
  it("without a guide handler it still offers the contact link and no button", () => {
    const html = renderToStaticMarkup(createElement(ExploreEmptyNext, { locale: "en" }));
    expect(html).not.toContain("<button");
    expect(html).toContain('href="/contact"');
  });
});
