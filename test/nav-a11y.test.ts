// LM-FE-08 section 3a: nav accessibility fixes. Source checks for removed roles and the R2 rule,
// plus server-rendered HTML for aria-current and the "opens in a new tab" note.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { currentProps } from "@/components/nav-menu";
import { MENU_UI } from "@/components/nav-menu-data";

const navMenu = readFileSync("components/nav-menu.tsx", "utf8");
const globals = readFileSync("app/globals.css", "utf8");
const landingCss = readFileSync("app/research-landing.css", "utf8");
const render = (locale: "en" | "ar", slug?: string) =>
  renderToStaticMarkup(createElement(USAMSite, slug ? { kind: "info", slug, initialLocale: locale } : { initialLocale: locale }));
const count = (html: string, text: string) => html.split(text).length - 1;

describe("K1: disclosure pattern, no app-style menu roles", () => {
  it("nav-menu.tsx has no role=menu, role=menuitem, role=none or aria-haspopup attribute", () => {
    expect(navMenu).not.toMatch(/role="menu"|role="menuitem"|role="none"|aria-haspopup=/);
  });
  it.each(["en", "ar"] as const)("%s: the rendered header has none of them", (locale) => {
    const html = render(locale);
    expect(html).not.toMatch(/role="menu"|role="menuitem"|aria-haspopup="true"/);
    expect(html).toMatch(/class="nav-menu-chevron"[^>]*aria-expanded="false"[^>]*aria-controls="/);
  });
});

describe("K6: aria-current", () => {
  it("currentProps matches only the same path", () => {
    expect(currentProps("/kids", "/kids")).toEqual({ "aria-current": "page" });
    expect(currentProps("/kids", "/about")).toEqual({});
    expect(currentProps("https://edu.usamif.com", "/kids")).toEqual({});
    expect(currentProps("/kids", undefined)).toEqual({});
  });
  it.each(["en", "ar"] as const)("%s: only links to /kids carry aria-current on /kids (panel and footer)", (locale) => {
    const links = [...render(locale, "kids").matchAll(/<a [^>]*aria-current="page"[^>]*>/g)].map((m) => m[0]);
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const a of links) expect(/href="([^"]+)"/.exec(a)![1]).toBe("/kids");
  });
});

describe("M6/F4: opens-in-a-new-tab note", () => {
  it.each(["en", "ar"] as const)("%s: strip and footer product links carry the note", (locale) => {
    const note = MENU_UI[locale].opensNewTab;
    const html = render(locale);
    const strip = html.slice(html.indexOf('class="discovery-strip"'));
    expect(count(strip.slice(0, strip.indexOf("</nav>")), note)).toBe(5);
    const col = html.slice(html.indexOf('id="footer-product"'), html.indexOf('id="footer-company"'));
    expect(count(col, note)).toBe(5);
  });
  it("the phone list uses the same note", () => {
    expect(count(navMenu, "ui.opensNewTab")).toBeGreaterThanOrEqual(2);
  });
});

describe("CSS fixes", () => {
  it("R2: the leftover mirror rule is gone", () => {
    expect(globals).not.toContain(".mobile-nav a svg:last-child");
  });
  it("M1: phone strip names are visually hidden, not display:none", () => {
    expect(globals).not.toContain(".discovery-strip a span{display:none}");
    expect(globals).toContain(".discovery-strip a span:not(.sr-only){position:absolute");
  });
  it("M2: the phone menu scrolls inside itself", () => {
    expect(landingCss).toMatch(/\.mobile-nav\{[^}]*max-block-size:calc\(100dvh - 90px\);overflow-y:auto/);
  });
});

describe("K8: skip link target can take focus", () => {
  it.each(["en", "ar"] as const)("%s: home and info pages", (locale) => {
    expect(render(locale)).toContain('<main id="main-content" tabindex="-1"');
    expect(render(locale, "about")).toContain('<main id="main-content" tabindex="-1"');
  });
});
