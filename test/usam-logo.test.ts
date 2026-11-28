// O17-LOGO: the shared USAM logo (components/usam-logo.tsx) and its use on
// every page of the site shell (home + every info route, EN and AR).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAM_LOGO_FILES, UsamLogo } from "@/components/usam-logo";
import { USAMSite } from "@/components/usam-site";
import { routes } from "@/data/products";

const render = (props: Parameters<typeof UsamLogo>[0]) => renderToStaticMarkup(createElement(UsamLogo, props));

describe("UsamLogo", () => {
  it("the size constants match the real PNG headers", () => {
    for (const file of Object.values(USAM_LOGO_FILES)) {
      const png = readFileSync(`public${file.src}`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], file.src).toEqual([file.width, file.height]);
    }
  });

  it("always has alt, width and height (ratio kept)", () => {
    const html = render({ variant: "full", height: 44 });
    expect(html).toContain('src="/brand/usam-logo.png"');
    expect(html).toContain('alt="USAM"');
    expect(html).toContain('height="44"');
    expect(html).toContain(`width="${Math.round((44 * 900) / 491)}"`);
    expect(render({ variant: "nav", height: 48 })).toContain('width="86"');
  });

  it("href makes a link named USAM home (English and Arabic)", () => {
    expect(render({ href: "/" })).toMatch(/^<a href="\/" class="usam-logo usam-logo-full" aria-label="USAM home">/);
    expect(render({ href: "/", locale: "ar" })).toContain('aria-label="الصفحة الرئيسية لـ USAM"');
  });

  it("priority loads eagerly; default is lazy", () => {
    expect(render({ priority: true })).toContain('loading="eager"');
    expect(render({})).toContain('loading="lazy"');
  });

  it("tone light is white on dark (invert + screen); auto leaves it to the theme CSS", () => {
    expect(render({ tone: "light" })).toContain("filter:invert(1);mix-blend-mode:screen");
    expect(render({})).not.toContain("style=");
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toContain(".theme-dark .usam-logo img{filter:invert(1);mix-blend-mode:screen}");
  });
});

describe.each(["en", "ar"] as const)("logo on every page (%s)", (locale) => {
  const pages: [string, string][] = [
    ["home", renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }))],
    ...Object.keys(routes).sort().map((slug): [string, string] => [`/${slug}`, renderToStaticMarkup(createElement(USAMSite, { kind: "info", slug, initialLocale: locale }))]),
  ];
  it.each(pages)("%s: header (nav logo, home link) and footer (full logo)", (_page, html) => {
    expect(html).toMatch(/<a href="\/" class="usam-logo usam-logo-nav brand" aria-label="[^"]+"><img src="\/brand\/usam-navigation-logo.png" width="86" height="48" alt="USAM"/);
    expect(html).toMatch(/<span class="usam-logo usam-logo-full"><img src="\/brand\/usam-logo.png" width="81" height="44" alt="USAM"/);
    expect(html).not.toContain("usam-wordmark.png");
  });
});
