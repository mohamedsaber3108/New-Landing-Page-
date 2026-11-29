import { describe, expect, it } from "vitest";
import { products } from "@/data/products";
import { checkoutUrl, packageCards } from "@/lib/packages";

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

  it("invents no prices: no card has a price until the owner sets one", () => {
    for (const card of packageCards) expect(card.price).toBeUndefined();
  });
});
