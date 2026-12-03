// LM-NF-01 (judges, PR #48): every product link in the header menus (desktop
// mega-menu and mobile list) carries from=usam and the page language.
import { describe, expect, it } from "vitest";
import { NAV_MENUS } from "@/components/nav-menu-data";
import { menuHref } from "@/components/nav-menu";
import { products } from "@/data/products";

describe("header menu product links (LM-NF-01)", () => {
  const external = NAV_MENUS.flatMap((m) => m.links).filter((l) => l.external);

  it("finds the 12 product links, each tied to a real product", () => {
    expect(external).toHaveLength(12);
    for (const l of external) expect(products.map((p) => p.id)).toContain(l.product);
  });

  it.each(["en", "ar"] as const)("%s: each opens its own product host with from=usam and the page language only", (locale) => {
    for (const l of external) {
      const u = new URL(menuHref(l, locale));
      expect(u.hostname).toBe(new URL(products.find((p) => p.id === l.product)!.domain).hostname);
      expect([...u.searchParams.keys()].sort()).toEqual(["from", "lang"]);
      expect(u.searchParams.get("from")).toBe("usam");
      expect(u.searchParams.get("lang")).toBe(locale);
    }
  });

  it("site links are unchanged", () => {
    for (const l of NAV_MENUS.flatMap((m) => m.links).filter((x) => !x.external)) {
      expect(menuHref(l, "ar")).toBe(l.href);
      expect(l.href.startsWith("/")).toBe(true);
    }
  });
});
