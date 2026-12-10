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
import { SYNONYM_GROUPS, normalizeSearch, synonymsFor, termIn, wordsOf } from "@/lib/search-synonyms";
import { products } from "@/data/products";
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
  it("expands coding terms in both languages, without the query itself", () => {
    const s = synonymsFor("Programming");
    expect(s).toContain("coding");
    expect(s).toContain(normalizeSearch("برمجة"));
    expect(s).not.toContain("programming");
    expect(synonymsFor("كود")).toContain("coding");
  });
  it("does not stretch python or developer to the Kids coding entry", () => {
    expect(synonymsFor("python")).toEqual([]);
    expect(synonymsFor("developer")).toEqual([]);
  });
  it("expands a 2-letter term and an Arabic word with its article", () => {
    expect(synonymsFor("my cv")).toContain("resume");
    expect(synonymsFor("الوظائف")).toContain("job");
  });
  it("returns nothing for empty, 1-character or unknown text", () => {
    expect(synonymsFor("")).toEqual([]);
    expect(synonymsFor("ه")).toEqual([]);
    expect(synonymsFor("zzqxwvkjh")).toEqual([]);
  });
});

describe("whole-word synonym matching", () => {
  it("never matches inside a longer word", () => {
    const words = wordsOf("decode steam مرتبط مدرسة");
    const text = "decode steam مرتبط مدرسة";
    for (const t of ["code", "team", normalizeSearch("مرتب"), normalizeSearch("درس")]) expect(termIn(t, words, text), t).toBe(false);
  });
  it("matches a whole word, an Arabic word with its article, and a multi-word term", () => {
    const text = "Learn coding with البرمجة and the العمل الحر track";
    const words = wordsOf(text);
    expect(termIn("coding", words, text)).toBe(true);
    expect(termIn(normalizeSearch("برمجة"), words, text)).toBe(true);
    expect(termIn(normalizeSearch("العمل الحر"), words, text)).toBe(true);
  });
});

describe("searchPublic with synonyms", () => {
  it("programming finds the real Coding entry and says it is the Kids product", () => {
    const { items } = searchPublic({ q: "programming", locale: "en" });
    expect(items.some((i) => i.title === "Coding" && i.productId === "kids")).toBe(true);
  });
  it("Arabic: كود finds البرمجة", () => {
    const { items } = searchPublic({ q: "كود", locale: "ar" });
    expect(items.some((i) => i.title === "البرمجة")).toBe(true);
  });
  it("python finds nothing, so the empty state with all platforms shows instead", () => {
    expect(searchPublic({ q: "python", locale: "en" }).items).toHaveLength(0);
    expect(searchPublic({ q: "بايثون", locale: "ar" }).items).toHaveLength(0);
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
  it("lists every real product with hand-off links in the page language", () => {
    const en = exploreAlternatives("en");
    expect(en).toHaveLength(products.length);
    for (const a of en) expect(a.href).toMatch(/^https:\/\/[a-z-]+\.usamif\.com\/\?from=usam&lang=en$/);
    expect(exploreAlternatives("ar")[0].label).toBe("يوزام للتعليم");
  });
  it("renders the links, the contact link and the guide button (EN)", () => {
    const html = renderToStaticMarkup(createElement(ExploreEmptyNext, { locale: "en", onGuide: () => {} }));
    expect(html.match(/class="product-link compact"/g)).toHaveLength(products.length);
    expect(html).toContain("opens in a new tab");
    expect(html).toContain('href="/contact"');
    expect(html).toContain("Ask the USAM guide");
    expect(html).toContain("not live AI");
  });
  it("renders in Arabic with no English text", () => {
    const html = renderToStaticMarkup(createElement(ExploreEmptyNext, { locale: "ar", onGuide: () => {} }));
    expect(html).toContain("اسأل دليل يوزام");
    expect(html.replace(/<[^>]*>/g, "")).not.toMatch(/[A-Za-z]/);
  });
  it("without a guide handler it still offers the contact link and no button", () => {
    const html = renderToStaticMarkup(createElement(ExploreEmptyNext, { locale: "en" }));
    expect(html).not.toContain("<button");
    expect(html).toContain('href="/contact"');
  });
});
