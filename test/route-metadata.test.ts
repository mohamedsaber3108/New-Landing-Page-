// Every info page has its own title, description and canonical in both languages,
// instead of repeating the home page's (lib/site-metadata.ts routeMetadata).
import { describe, expect, it } from "vitest";
import { routes } from "@/data/products";
import { siteCopy } from "@/lib/copy";
import { routeMetadata, siteMetadata } from "@/lib/site-metadata";

describe.each(["en", "ar"] as const)("info page metadata (%s)", (locale) => {
  const home = siteMetadata(locale);
  const slugs = Object.keys(routes);

  it.each(slugs)("/%s has its own title, description and canonical", (slug) => {
    const page = siteCopy[locale].routes[slug];
    const m = routeMetadata(locale, slug, page);
    expect(m.title).not.toEqual(home.title);
    expect(m.title).toMatch(locale === "ar" ? / \| يوزام$/ : / \| USAM$/);
    expect(m.description).toBe(page.intro);
    expect(m.description).not.toEqual(home.description);
    expect(m.alternates?.canonical).toBe(`/${slug}`);
  });

  it("titles are unique across info pages", () => {
    const titles = slugs.map((s) => routeMetadata(locale, s, siteCopy[locale].routes[s]).title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
