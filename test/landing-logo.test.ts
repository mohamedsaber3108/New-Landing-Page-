// Landing-only: the shared USAM logo is on every page of this site's shell
// (home + every info route, EN and AR). Component behaviour is tested in
// test/usam-logo.test.ts.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { routes } from "@/data/products";

describe.each(["en", "ar"] as const)("logo on every page (%s)", (locale) => {
  const pages: [string, string][] = [
    ["home", renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }))],
    ...Object.keys(routes).sort().map((slug): [string, string] => [`/${slug}`, renderToStaticMarkup(createElement(USAMSite, { kind: "info", slug, initialLocale: locale }))]),
  ];
  it.each(pages)("%s: header (nav logo, home link) and footer (full logo)", (_page, html) => {
    expect(html).toMatch(/<a href="\/" class="usam-logo usam-logo-nav brand" aria-label="[^"]+"><img src="\/brand\/usam-navigation-logo-400.png" width="86" height="48" alt="USAM"/);
    expect(html).toMatch(/<span class="usam-logo usam-logo-full"><img src="\/brand\/usam-logo.png" width="81" height="44" alt="USAM"/);
    expect(html).not.toContain("usam-wordmark.png");
  });
});
