// LM-TST-09 / LND-FE-13: route smoke (BLOCKING). Every public route, English and Arabic:
// status 200, no error-shell text, exactly one h1 with text, and one route-specific working element.
// The slug list is read from data/products.ts, so a new slug without a SELECTORS entry fails here.
// shortcut: the app has no custom not-found or error page (app/ has none), so the error-shell check
// looks for the framework's standard texts; if a custom error page is added, add its text to ERROR_TEXT.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const productsSrc = readFileSync(new URL("../data/products.ts", import.meta.url), "utf8");
const routesBlock = /export const routes[^=]*=\s*\{([\s\S]*?)\n\};/.exec(productsSrc)?.[1] ?? "";
const SLUGS = [...routesBlock.matchAll(/^ {2}(?:"([^"]+)"|([A-Za-z][\w-]*)):\s*\{/gm)].map((m) => m[1] ?? m[2]);

// One or more selectors per route. The first one that matches must be visible.
const SELECTORS = {
  "about": [".rich-cards article"],
  "ecosystem": [".ecosystem-table tbody tr"],
  "explore": ['.explore-search input[type="search"]'],
  "how-it-works": [".rich-steps li"],
  "for-individuals": [".rich-details details"],
  "for-enterprises": ["#enquiry-form form"],
  "government": ["#enquiry-form form"],
  "for-talent": [".rich-steps li"],
  "kids": [".rich-steps li"],
  "pricing": [".package-grid"],
  "tools": [".tool-card"],
  "start": [".free-tool"],
  "try": [".tool-task"],
  "offer-check": [".free-tool"],
  "price-my-work": [".free-tool"],
  "finish-date": [".free-tool"],
  "templates": [".free-tool"],
  "job-or-independent": [".compare-grid"],
  "contact": [".lead-form form"],
  "trust": [".rich-cards article"],
  "faq": [".faq-list details"],
  "guide": [".guide-page textarea"],
  "legal": ['.page-details a[href^="/"]'],
  "privacy": [".page-details h2"],
  "terms": [".page-details h2"],
  "cookies": [".page-details h2"],
  "refunds": [".page-details h2"],
  "payments": [".page-details h2"],
  "ai-use": [".page-details h2"],
  "privacy-requests": [".page-details form"],
  "status": [".status-steps li"],
  "sitemap": ['.human-sitemap a[href^="/"]'],
};

const ERROR_TEXT = /This page could not be found|Application error|Internal Server Error|Unhandled Runtime Error|Something went wrong|Server Error/i;
const LOCALES = ["en", "ar"];

// path, selectors, and where the h1 only appears after the page script has run.
const ROUTES = [
  { path: "/", selectors: [".hero-reframe .primary-button", ".route-lanes"] },
  ...SLUGS.map((slug) => ({ path: `/${slug}`, selectors: SELECTORS[slug] ?? [] })),
  { path: "/admin", selectors: [".admin-form #passphrase"] },
];

let ipSeq = 0;

test("every slug in data/products.ts has a smoke selector, and no entry is stale", () => {
  expect(SLUGS.length, "slugs were read from data/products.ts").toBeGreaterThan(20);
  expect(SLUGS.filter((s) => !SELECTORS[s]), "slugs without a selector entry").toEqual([]);
  expect(Object.keys(SELECTORS).filter((s) => !SLUGS.includes(s)), "selector entries for slugs that no longer exist").toEqual([]);
});

test("/changelog is gone: 404 in both languages, and not linked from the home page footer", async ({ browser, baseURL }) => {
  ipSeq += 1;
  const context = await browser.newContext({ extraHTTPHeaders: { "X-Real-IP": `10.89.0.${ipSeq}` } });
  try {
    for (const locale of ["en", "ar"]) {
      await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
      const res = await context.request.get(baseURL + "/changelog", { failOnStatusCode: false });
      expect(res.status(), `/changelog (${locale})`).toBe(404);
    }
    const home = await (await context.request.get(baseURL + "/")).text();
    expect(home).not.toContain('href="/changelog"');
    const sitemap = await (await context.request.get(baseURL + "/sitemap.xml")).text();
    expect(sitemap).not.toContain("/changelog");
  } finally {
    await context.close();
  }
});

test("an unknown path is a real 404, so the error check can fail", async ({ browser, baseURL }) => {
  ipSeq += 1;
  const context = await browser.newContext({ extraHTTPHeaders: { "X-Real-IP": `10.89.0.${ipSeq}` } });
  try {
    const res = await context.request.get(baseURL + "/no-such-page-smoke-check", { failOnStatusCode: false });
    expect(res.status()).toBe(404);
    // The error check must be able to see a real error page, or it proves nothing.
    expect(await res.text()).toMatch(ERROR_TEXT);
  } finally {
    await context.close();
  }
});

for (const locale of LOCALES) {
  for (const route of ROUTES) {
    test(`smoke: ${route.path} loads and works (${locale})`, async ({ browser, baseURL }) => {
      expect(route.selectors.length, `${route.path} has a selector entry`).toBeGreaterThan(0);
      ipSeq += 1;
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", extraHTTPHeaders: { "X-Real-IP": `10.89.0.${ipSeq}` } });
      try {
        await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
        const page = await context.newPage();
        const response = await page.goto(baseURL + route.path);
        expect(response?.status(), `${route.path} status`).toBe(200);

        // The working element comes first: it proves the page script ran, so the h1 check below is stable.
        let found = null;
        for (const selector of route.selectors) {
          const first = page.locator(selector).first();
          try {
            await expect(first).toBeVisible();
            found = selector;
            break;
          } catch {
            // try the next selector
          }
        }
        expect(found, `${route.path} (${locale}): none of ${JSON.stringify(route.selectors)} is visible`).not.toBeNull();

        const bodyText = await page.locator("body").innerText();
        expect(bodyText, `${route.path} (${locale}) shows an error shell`).not.toMatch(ERROR_TEXT);
        await expect(page.locator("#__next_error__"), `${route.path} error root`).toHaveCount(0);

        await expect(page.locator("h1"), `${route.path} has exactly one h1`).toHaveCount(1);
        const h1 = ((await page.locator("h1").first().textContent()) ?? "").trim();
        expect(h1.length, `${route.path} h1 has text`).toBeGreaterThan(0);
        expect(h1, `${route.path} h1 is not an error code`).not.toMatch(/^(404|500)$/);

        // The page script really runs: the header theme button switches the page to dark.
        // (Most selectors above are server HTML, so without this a dead script would pass.)
        if (route.path !== "/admin") {
          await page.locator(".site-header .icon-button").click();
          await expect(page.locator(".usam-app.usam-dark"), `${route.path} (${locale}) page script runs`).toHaveCount(1);
        }
      } finally {
        await context.close();
      }
    });
  }
}
