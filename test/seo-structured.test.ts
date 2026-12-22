import { describe, expect, it } from "vitest";
import { breadcrumbLd, faqLd, ldString, organizationLd, websiteLd } from "@/lib/seo/json-ld";
import { SOCIAL_LINKS } from "@/lib/footer-links";
import { routeMetadata, siteMetadata } from "@/lib/site-metadata";
import { docsMetadata } from "@/lib/docs/meta";

describe("JSON-LD", () => {
  it("Organization has name USAM, url, logo and the three social links", () => {
    const o = organizationLd() as { name: string; url: string; logo: string; sameAs: string[] };
    expect(o.name).toBe("USAM");
    expect(o.url).toMatch(/^https:\/\//);
    expect(o.logo).toMatch(/\/brand\/usam-logo\.png$/);
    expect(o.sameAs).toEqual(SOCIAL_LINKS.map((l) => l.href));
    expect(o.sameAs).toHaveLength(3);
  });

  it("WebSite searches the Docs", () => {
    const w = websiteLd() as { potentialAction: { target: { urlTemplate: string } } };
    expect(w.potentialAction.target.urlTemplate).toMatch(/\/docs\?q=\{search_term_string\}$/);
  });

  it("BreadcrumbList is numbered from 1 and skips item for a part without a page", () => {
    const b = breadcrumbLd([{ name: "Docs", path: "/docs" }, { name: "Help" }, { name: "FAQ", path: "/docs/help/faq" }]) as { itemListElement: { position: number; item?: string }[] };
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(b.itemListElement[1].item).toBeUndefined();
    expect(b.itemListElement[2].item).toMatch(/\/docs\/help\/faq$/);
  });

  it("FAQPage lists each question with its answer", () => {
    const f = faqLd([{ title: "Q1", body: "A1" }]) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
    expect(f.mainEntity[0].name).toBe("Q1");
    expect(f.mainEntity[0].acceptedAnswer.text).toBe("A1");
  });

  it("escapes the tag-closing character", () => {
    expect(ldString({ a: "</script><b>" })).not.toContain("<");
  });
});

describe("hreflang and canonical", () => {
  it("every page type names a canonical and en, ar, x-default alternates", () => {
    const all = [siteMetadata("en"), routeMetadata("ar", "faq", { title: "x", intro: "y" }), docsMetadata("en", null)];
    for (const m of all) {
      expect(m.alternates?.canonical).toBeTruthy();
      expect(Object.keys(m.alternates?.languages ?? {}).sort()).toEqual(["ar", "en", "x-default"]);
    }
  });
});
