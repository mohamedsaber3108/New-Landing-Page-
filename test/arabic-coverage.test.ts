// Order 017 full Arabic: in Arabic, every page shows Arabic text and Arabic
// labels for screen readers. Rule in e2e/arabic-rule.mjs (also used by the
// browser test e2e/arabic.spec.mjs for states the server never renders:
// open menus, dialogs, form errors). Text inside lang="en" (the "English"
// language switch) is skipped.

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { routes } from "@/data/products";
import { routeMetadata, siteMetadata } from "@/lib/site-metadata";
import { siteCopy } from "@/lib/copy";
import { ATTRS, leftoverLatin } from "../e2e/arabic-rule.mjs";

function latinLeft(html: string): string[] {
  const body = html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<span lang="en">[^<]*<\/span>/g, "");
  const texts = [...body.matchAll(/>([^<>]+)</g)].map((m) => m[1]);
  const attrRe = new RegExp("\\s(?:" + ATTRS.join("|") + ")=\"([^\"]+)\"", "g");
  const attrs = [...body.matchAll(attrRe)].map((m) => m[1]);
  return [...texts, ...attrs].map((t) => t.trim()).filter((t) => t && leftoverLatin(t));
}

const pages: [string, Record<string, unknown>][] = [
  ["home", {}],
  ...Object.keys(routes).sort().map((slug) => [slug, { kind: "info", slug }] as [string, Record<string, unknown>]),
];

describe("the rule", () => {
  it("catches mixed and short English, allows brand, e-mail and domains", () => {
    expect(leftoverLatin("عن Education")).toBe(true);
    expect(leftoverLatin("أدوات AI")).toBe(true);
    expect(leftoverLatin("Learn")).toBe(true);
    expect(leftoverLatin("الصفحة الرئيسية لـ USAM")).toBe(false);
    expect(leftoverLatin("support@usamif.com")).toBe(false);
    expect(leftoverLatin("edu.usamif.com")).toBe(false);
    expect(leftoverLatin("USAM-XXXXXX")).toBe(false);
  });
});

describe("Arabic pages have no English text left (server HTML)", () => {
  it.each(pages)("%s", (_name, props) => {
    const html = renderToStaticMarkup(createElement(USAMSite, { ...props, initialLocale: "ar" } as never));
    expect(latinLeft(html)).toEqual([]);
  });

  it("marks the English switch as English", () => {
    const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: "ar" }));
    expect(html).toContain("<span lang=\"en\">English</span>");
  });
});

describe("site metadata per locale", () => {
  it("Arabic title, description and Open Graph", () => {
    const m = siteMetadata("ar");
    for (const v of [m.title, m.description, m.openGraph?.title, m.openGraph?.description]) {
      expect(String(v)).toMatch(/[\u0600-\u06FF]/);
      expect(leftoverLatin(String(v))).toBe(false);
    }
    expect((m.openGraph as { locale?: string }).locale).toBe("ar_AR");
  });
  it("English stays as it was", () => {
    const m = siteMetadata("en");
    expect(m.title).toBe("USAM — Learn, Grow, Earn");
    expect((m.openGraph as { locale?: string }).locale).toBe("en_US");
  });
  it("info pages set their own title in the visitor's language; unknown slugs set nothing", async () => {
    const mod = (await import("@/app/[...slug]/page")) as Record<string, unknown>;
    expect(mod.metadata).toBeUndefined();
    // LM-FE-23 (updated in landing/final-decisions): each info page has its own canonical, title and
    // description from the locale copy (never an English title on an Arabic page). Per-page values are
    // checked in test/route-metadata.test.ts; the Arabic one here.
    const ar = routeMetadata("ar", "faq", siteCopy.ar.routes.faq);
    expect(ar.title).toBe(`${siteCopy.ar.routes.faq.title.replace(/[.。]$/, "")} | يوزام`);
    expect(ar.alternates?.canonical).toBe("/faq");
    const gen = mod.generateMetadata as (a: { params: Promise<{ slug: string[] }> }) => Promise<Record<string, unknown>>;
    expect(typeof gen).toBe("function");
    expect(await gen({ params: Promise.resolve({ slug: ["no-such-page"] }) })).toEqual({});
    expect(await gen({ params: Promise.resolve({ slug: ["constructor"] }) })).toEqual({});
    expect(await gen({ params: Promise.resolve({ slug: ["__proto__"] }) })).toEqual({});
  });
});
