// LM-FE-23 (check only) / LND-FE-14: the main pages are readable with JavaScript OFF.
// Only the server HTML counts: title, one h1, main text, html lang/dir, absolute canonical.
// Also: /sitemap.xml lists the pages and every <loc> answers 200; /robots.txt names the sitemap.
// No prerender is applied here; this spec only checks what the server already sends.
// shortcut: the canonical origin comes from USAM_SITE_URL (default https://usamif.com, same as lib/site.ts);
// run the spec with the same value the server uses.
// The X-Real-IP header only avoids the app's rate limits on a server that trusts it
// (our nginx sets it, and the app reads it). It is not proof of a client address.
import { test, expect } from "@playwright/test";

const PAGES = ["/", "/for-individuals", "/for-enterprises", "/government", "/explore", "/how-it-works", "/faq", "/trust", "/about", "/contact"];
const LOCALES = ["en", "ar"];
const SITE_ORIGIN = (process.env.USAM_SITE_URL || "https://usamif.com").replace(/\/+$/, "");
const MIN_MAIN_CHARS = 200;

let ipSeq = 0;
const nextIp = () => {
  ipSeq += 1;
  return `10.87.0.${ipSeq}`;
};

for (const locale of LOCALES) {
  for (const path of PAGES) {
    test(`no-js: ${path} is readable without JavaScript (${locale})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ javaScriptEnabled: false, extraHTTPHeaders: { "X-Real-IP": nextIp() } });
      try {
        await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
        const page = await context.newPage();
        const response = await page.goto(baseURL + path, { waitUntil: "domcontentloaded" });
        expect(response?.status(), `${path} status`).toBe(200);

        expect((await page.title()).trim().length, `${path} has a non-empty title`).toBeGreaterThan(0);

        await expect(page.locator("h1"), `${path} has exactly one h1`).toHaveCount(1);
        expect(((await page.locator("h1").first().textContent()) ?? "").trim().length, `${path} h1 has text`).toBeGreaterThan(0);

        await expect(page.locator("main"), `${path} has a main element`).toHaveCount(1);
        const mainText = ((await page.locator("main").first().textContent()) ?? "").replace(/\s+/g, " ").trim();
        expect(mainText.length, `${path} main text length`).toBeGreaterThanOrEqual(MIN_MAIN_CHARS);

        expect(await page.getAttribute("html", "lang"), `${path} html lang`).toBe(locale);
        expect(await page.getAttribute("html", "dir"), `${path} html dir`).toBe(locale === "ar" ? "rtl" : "ltr");

        const canonical = await page.locator('link[rel="canonical"]').first().getAttribute("href");
        expect(canonical, `${path} has a canonical link`).toBeTruthy();
        expect(canonical, `${path} canonical is absolute`).toMatch(/^https?:\/\//);
        const url = new URL(canonical);
        expect(url.origin, `${path} canonical is on the site origin`).toBe(SITE_ORIGIN);
        expect(url.pathname, `${path} canonical points at its own page`).toBe(path);

        // PR 102 SEO fix: description and canonical are in <head> (not streamed into <body>).
        const description = await page.locator('head meta[name="description"]').first().getAttribute("content");
        expect((description ?? "").trim().length, `${path} has a description in head`).toBeGreaterThan(0);
        await expect(page.locator('head link[rel="canonical"]'), `${path} canonical is in head`).toHaveCount(1);
      } finally {
        await context.close();
      }
    });
  }
}

test("sitemap.xml is XML, lists the main pages, and every <loc> returns 200", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ extraHTTPHeaders: { "X-Real-IP": nextIp() } });
  try {
    const res = await context.request.get(baseURL + "/sitemap.xml");
    expect(res.status(), "/sitemap.xml status").toBe(200);
    expect(res.headers()["content-type"] ?? "", "/sitemap.xml content type").toMatch(/xml/i);
    const body = await res.text();
    expect(body, "sitemap has a urlset").toContain("<urlset");
    const locs = [...body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    expect(locs.length, "sitemap has entries").toBeGreaterThan(0);
    const paths = locs.map((loc) => {
      const u = new URL(loc);
      expect(u.origin, `${loc} is on the site origin`).toBe(SITE_ORIGIN);
      return u.pathname || "/";
    });
    for (const p of PAGES) expect(paths, `sitemap lists ${p}`).toContain(p);
    const failures = [];
    for (const p of paths) {
      const r = await context.request.get(baseURL + p, { maxRedirects: 5 });
      if (r.status() !== 200) failures.push(`${p} -> ${r.status()}`);
    }
    console.log(`sitemap: ${paths.length} <loc> entries checked`);
    expect(failures, "every sitemap URL answers 200").toEqual([]);
  } finally {
    await context.close();
  }
});

test("robots.txt is 200 and names the sitemap", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ extraHTTPHeaders: { "X-Real-IP": nextIp() } });
  try {
    const res = await context.request.get(baseURL + "/robots.txt");
    expect(res.status(), "/robots.txt status").toBe(200);
    expect(await res.text(), "robots.txt names the sitemap").toMatch(new RegExp(`^sitemap:\\s*${SITE_ORIGIN.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/sitemap\\.xml\\s*$`, "im"));
  } finally {
    await context.close();
  }
});
