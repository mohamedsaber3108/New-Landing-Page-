import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PackageCards } from "@/components/package-cards";
import { products } from "@/data/products";
import { checkoutUrl, packageCards } from "@/lib/packages";
import { PRODUCT_PRICING } from "@/lib/marketing/prices";

describe("package cards (owner order 017)", () => {
  it("has one card per product", () => {
    expect(packageCards.map((c) => c.product).sort()).toEqual(products.map((p) => p.id).sort());
  });

  it("links each card to its own product site with the package id and no personal data", () => {
    for (const card of packageCards) {
      const product = products.find((p) => p.id === card.product)!;
      const url = new URL(checkoutUrl(card));
      expect(url.origin).toBe(new URL(product.domain).origin);
      expect(url.searchParams.get("package")).toBe(card.packageId);
      expect(url.searchParams.get("from")).toBe("usam");
      expect([...url.searchParams.keys()].sort()).toEqual(["from", "package"]);
    }
  });

  it("never sends a visitor to an untrusted host", () => {
    const bad = { product: "education" as const, packageId: "x", checkoutPath: "https://evil.example/pay" };
    const url = checkoutUrl(bad);
    expect(new URL(url).hostname).toBe(new URL(products[0].domain).hostname);
  });

  it.each([
    "//evil.example/x",
    "/\\evil.example/x",
    "/\t/evil.example/x",
    "javascript:alert(1)",
    "https://edu.usamif.com@evil.example/",
    "https://evil.example/pay",
  ])("keeps checkoutPath %j on the product host", (checkoutPath) => {
    const url = new URL(checkoutUrl({ product: "education", packageId: "x", checkoutPath }));
    expect(url.hostname).toBe(new URL(products.find((p) => p.id === "education")!.domain).hostname);
    expect(url.protocol).toBe("https:");
  });

  it("falls back to a local page when the product domain is not trusted", () => {
    expect(checkoutUrl(packageCards[0], "https://evil.example")).toBe("/pricing");
    expect(checkoutUrl(packageCards[0], "not a url")).toBe("/pricing");
  });

  it.each(["en", "ar"] as const)("renders new-tab links whose name starts with the visible text (%s)", (locale) => {
    const html = renderToStaticMarkup(createElement(PackageCards, { locale }));
    const links = [...html.matchAll(/<a [^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);
    // One card per product, all six with the same layout.
    expect(links).toHaveLength(6);
    const visible = locale === "ar" ? "اعرض الباقات والأسعار" : "See plans and pricing";
    for (const a of links) {
      expect(a).toMatch(/ target="_blank"/);
      expect(a).toMatch(/ rel="noopener noreferrer"/);
      const label = /aria-label="([^"]*)"/.exec(a)![1];
      expect(label.startsWith(visible + "،") || label.startsWith(visible + ",")).toBe(true);
      expect(a).toContain(">" + visible + "<");
    }
  });

  it("invents no prices: no card has a price until the owner sets one", () => {
    for (const card of packageCards) expect(card.price).toBeUndefined();
  });

  it.each(["en", "ar"] as const)("opens each product's own pricing page and shows no price (%s)", (locale) => {
    const html = renderToStaticMarkup(createElement(PackageCards, { locale }));
    for (const url of [
      "https://edu.usamif.com/pricing",
      "https://jobs.usamif.com/pricing",
      "https://freelancing-platform.usamif.com/pricing",
      "https://kids.usamif.com/pricing",
      "https://languages.usamif.com/#pricing",
      "https://communities.usamif.com/pricing",
    ]) expect(html).toContain('href="' + url + '"');
    for (const pp of PRODUCT_PRICING) expect(pp.tags[locale]).toHaveLength(3);
    expect(html).not.toMatch(/\d\s*(?:EGP|USD|SAR|AED|\$|جنيه|ج\.م)|(?:EGP|USD|SAR|AED|\$|جنيه|ج\.م)\s*\d|[٠-٩]/);
    expect(html).not.toMatch(/\bFree\b|\/ ?month|per month/i);
  });
});
