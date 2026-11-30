// LND-FE-04: 5-second home intro. Boot script rules, CSS rules, no SSR change.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { INTRO_BOOT } from "@/lib/intro";

function boot(opts: { path?: string; reduce?: boolean; navType?: string; referrer?: string }) {
  const attrs: Record<string, string> = {};
  const origin = "https://usamif.com";
  runInNewContext(INTRO_BOOT, {
    location: { pathname: opts.path ?? "/", origin },
    matchMedia: () => ({ matches: !!opts.reduce }),
    performance: { getEntriesByType: () => [{ type: opts.navType ?? "navigate" }] },
    document: { referrer: opts.referrer ?? "", documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; } } },
    URL,
  });
  return attrs["data-intro"];
}

describe("home intro boot script (LND-FE-04)", () => {
  it("plays on a fresh visit to the home page", () => {
    expect(boot({})).toBe("play");
    expect(boot({ referrer: "https://www.google.com/" })).toBe("play");
  });
  it("does not play under reduced motion, off the home page, on reload, Back/Forward or from another USAM page", () => {
    expect(boot({ reduce: true })).toBeUndefined();
    expect(boot({ path: "/about" })).toBeUndefined();
    expect(boot({ navType: "reload" })).toBeUndefined();
    expect(boot({ navType: "back_forward" })).toBeUndefined();
    expect(boot({ referrer: "https://usamif.com/about" })).toBeUndefined();
  });
  it("stores nothing: no cookie, no storage", () => {
    expect(INTRO_BOOT).not.toMatch(/cookie|localStorage|sessionStorage/);
  });
});

describe("home intro CSS", () => {
  const css = readFileSync("components/home-intro.css", "utf8");
  it("uses the kit hero duration and only opacity and transform", () => {
    expect(css).toContain("var(--usam-motion-duration-hero)");
    const frames = [...css.matchAll(/@keyframes[^{]+\{([\s\S]*?)\n\}/g)].map((m) => m[1]).join(" ");
    const props = [...frames.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect([...new Set(props)].sort()).toEqual(["opacity", "transform"]);
  });
  it("the h1 never fades (first contentful paint is not delayed)", () => {
    const lift = /@keyframes usam-intro-lift \{([\s\S]*?)\n\}/.exec(css)![1];
    expect(lift).not.toContain("opacity");
  });
  it("is off under reduced motion and in print", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*html\[data-intro\] \.hero-reframe \* \{ animation: none !important; \}/);
    expect(css).toMatch(/@media print \{\s*html\[data-intro\] \.hero-reframe \* \{ animation: none !important; \}/);
  });
});

describe("server HTML", () => {
  it.each(["en", "ar"] as const)("has no intro markup (works without JS) (%s)", (locale) => {
    const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }));
    expect(html).not.toContain("intro-skip");
    expect(html).not.toContain("data-intro");
  });
});
