// LM-NF-19: product destination card facts. No invented data, no prices, Arabic without English.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductFacts } from "@/components/product-facts";
import { products, trustedDomain, type Product } from "@/data/products";
import { leftoverLatin } from "../e2e/arabic-rule.mjs";

const PRICE_LIKE = /[$€£]|\b(?:EGP|USD|EUR|SAR|AED)\b|\b(?:free|pound|pounds)\b|\d+\s*(?:\/\s*mo|a month|per year)|ج\.م|جنيه|دولار|يورو|ريال|درهم|مجان|per month|شهري/i;
const render = (product: Product, locale: "en" | "ar") => renderToStaticMarkup(createElement(ProductFacts, { product, locale }));
const texts = (html: string) => [...html.matchAll(/>([^<>]+)</g)].map((m) => m[1].trim()).filter(Boolean);

describe("product facts data", () => {
  it.each(products.map((p) => [p.id, p] as const))("%s has every field", (_id, p) => {
    expect(p.task.length).toBeGreaterThan(0);
    expect(p.arabicTask).toMatch(/[\u0600-\u06FF]/);
    expect(["required", "not_required", "unknown"]).toContain(p.account);
    if (p.pricingUrl !== null) {
      expect(new URL(p.pricingUrl).protocol).toBe("https:");
      expect(trustedDomain(p.pricingUrl)).toBe(p.pricingUrl);
    }
    expect(p.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(p.reviewedAt))).toBe(false);
  });

  it("has no price-like text in product data", () => {
    expect(JSON.stringify(products)).not.toMatch(PRICE_LIKE);
  });
});

describe("product facts card", () => {
  it.each(["en", "ar"] as const)("shows no price-like text (%s)", (locale) => {
    for (const p of products) expect(render(p, locale)).not.toMatch(PRICE_LIKE);
  });

  it("unknown account and no pricing page show only the task (EN)", () => {
    const html = render({ ...products[0], account: "unknown", pricingUrl: null }, "en");
    expect(html).not.toContain("check inside the product");
    expect(html).not.toContain("Account and pricing");
    expect(html).toContain("Task");
  });

  it("unknown account and no pricing page show only the task (AR)", () => {
    const html = render({ ...products[0], account: "unknown", pricingUrl: null }, "ar");
    expect(html).not.toContain("تحقق من داخل المنتج");
    expect(html).not.toContain("الحساب والأسعار");
    expect(html).toContain("المهمة");
  });

  it("a known account and a trusted pricing page show the link with a visible new-tab note", () => {
    // Test fixture only: the repo has no verified pricing URL yet.
    const p = { ...products[0], account: "required" as const, pricingUrl: "https://edu.usamif.com/pricing" };
    const en = render(p, "en");
    expect(en).toContain("An account is needed.");
    expect(en).toContain("href=\"https://edu.usamif.com/pricing\"");
    expect(en).toContain("target=\"_blank\"");
    expect(en).toContain("rel=\"noopener noreferrer\"");
    expect(en).toContain("(opens in a new tab)");
    expect(en).not.toContain("check inside the product");
    expect(render({ ...p, account: "not_required" }, "ar")).toContain("لا يلزم حساب.");
  });

  it("never links a pricing URL on an untrusted host", () => {
    const html = render({ ...products[0], pricingUrl: "https://evil.example/pricing" }, "en");
    expect(html).not.toContain("evil.example");
    expect(html).not.toContain("check inside the product");
    expect(html).not.toContain("Account and pricing");
  });

  it("Arabic card has no English left", () => {
    for (const p of products) {
      for (const account of ["required", "not_required", "unknown"] as const) {
        for (const pricingUrl of [null, "https://edu.usamif.com/pricing"]) {
          const html = render({ ...p, account, pricingUrl: pricingUrl && p.domain + "/pricing" }, "ar");
          expect(texts(html).filter((t) => leftoverLatin(t))).toEqual([]);
        }
      }
    }
  });

});

describe("no date on the public card (owner decision 2026-12-20)", () => {
  it.each(["en", "ar"] as const)("shows no check date, no <time>, no year (%s)", (locale) => {
    for (const p of products) {
      const html = render(p, locale);
      expect(html).not.toContain("<time");
      expect(html).not.toContain("Checked against");
      expect(html).not.toContain("آخر تحقق");
      expect(html).not.toMatch(/20\d\d/);
    }
  });

  it("the check date stays in the data, for the admin registry", () => {
    for (const p of products) expect(p.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("pricing link guard", () => {
  it("links only https URLs", async () => {
    const { isHttps } = await import("@/components/product-facts");
    expect(isHttps("https://education.usamif.com/pricing")).toBe(true);
    expect(isHttps("http://education.usamif.com/pricing")).toBe(false);
    expect(isHttps("javascript:alert(1)")).toBe(false);
    expect(isHttps("not a url")).toBe(false);
  });
});
