// Order 017 full Arabic: in Arabic, every page shows Arabic text and Arabic
// labels for screen readers. Only names that stay in Latin script are allowed:
// the USAM brand, e-mail, domains, cookie names, sample formats and the
// "English" language switch (marked lang=en).

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { routes } from "@/data/products";
import { siteMetadata } from "@/lib/site-metadata";

const allowed = [
  /^USAM$/,
  /^English$/,
  /^[\w.+-]+@[\w.-]+$/, // e-mail
  /^([\w-]+\.)+[a-z]{2,}$/, // domain
  /^usam-(locale|theme|consent)$/, // cookie names
  /^USAM-X+$/, // reference format sample
  /^\+20 1XX XXX XXXX$/, // phone format sample
];

function latinOnly(html: string): string[] {
  const body = html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "");
  const texts = [...body.matchAll(/>([^<>]+)</g)].map((m) => m[1]);
  const attrs = [...body.matchAll(/(?:aria-label|alt|placeholder|title)="([^"]+)"/g)].map((m) => m[1]);
  return [...texts, ...attrs]
    .map((t) => t.trim())
    .filter((t) => /[A-Za-z]{3,}/.test(t) && !/[\u0600-\u06FF]/.test(t))
    .filter((t) => !allowed.some((re) => re.test(t)));
}

const pages: [string, Record<string, unknown>][] = [
  ["home", {}],
  ...Object.keys(routes).sort().map((slug) => [slug, { kind: "info", slug }] as [string, Record<string, unknown>]),
];

describe("Arabic pages have no English text left", () => {
  it.each(pages)("%s", (_name, props) => {
    const html = renderToStaticMarkup(createElement(USAMSite, { ...props, initialLocale: "ar" } as never));
    expect(latinOnly(html)).toEqual([]);
  });

  it("marks the English switch as English", () => {
    const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: "ar" }));
    expect(html).toContain("<span lang=\"en\">English</span>");
  });
});

describe("site metadata per locale", () => {
  it("Arabic title, description and Open Graph", () => {
    const m = siteMetadata("ar");
    for (const v of [m.title, m.description, m.openGraph?.title, m.openGraph?.description]) expect(String(v)).toMatch(/[\u0600-\u06FF]/);
    expect((m.openGraph as { locale?: string }).locale).toBe("ar_AR");
  });
  it("English stays as it was", () => {
    const m = siteMetadata("en");
    expect(m.title).toBe("USAM — Learn, Grow, Earn");
    expect((m.openGraph as { locale?: string }).locale).toBe("en_US");
  });
});
