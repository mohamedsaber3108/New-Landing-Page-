// LM-TST-08 / LND-FE-13: screenshots for a person to look at (REPORT-ONLY).
// Home, /explore, /contact, /for-enterprises and /admin (sign-in), English and Arabic, light and dark,
// 360x800 and 1280x900, reduced motion on. Files: test-results/screenshots/<route>-<locale>-<theme>-<width>.png
// under the repo root. CI uploads that folder as an artifact. There is no baseline and no pixel comparison:
// the test fails only when a page does not load.
// shortcut: /admin has no dark theme, so its "dark" shots only set the browser colour scheme; add a
// dark admin theme before reading those two as dark.
import { test, expect } from "@playwright/test";
import { join } from "node:path";

const OUT_DIR = join(process.cwd(), "test-results", "screenshots");
const ROUTES = [
  { name: "home", path: "/" },
  { name: "explore", path: "/explore" },
  { name: "contact", path: "/contact" },
  { name: "for-enterprises", path: "/for-enterprises" },
  { name: "admin", path: "/admin" },
];
const LOCALES = ["en", "ar"];
const THEMES = ["light", "dark"];
const SIZES = [
  { width: 360, height: 800 },
  { width: 1280, height: 900 },
];

let ipSeq = 0;

for (const route of ROUTES) {
  for (const locale of LOCALES) {
    for (const theme of THEMES) {
      for (const size of SIZES) {
        test(`screenshot ${route.name} ${locale} ${theme} ${size.width}`, async ({ browser, baseURL }) => {
          ipSeq += 1;
          const context = await browser.newContext({
            viewport: size,
            reducedMotion: "reduce",
            colorScheme: theme,
            extraHTTPHeaders: { "X-Real-IP": `10.90.0.${ipSeq}` },
          });
          try {
            await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
            // The site restores its saved language and theme from localStorage after it loads.
            await context.addInitScript(
              ([l, t]) => {
                try {
                  localStorage.setItem("usam-locale", l);
                  localStorage.setItem("usam-theme", t);
                } catch {
                  // storage blocked: the shot still shows the cookie language
                }
              },
              [locale, theme],
            );
            const page = await context.newPage();
            const response = await page.goto(baseURL + route.path);
            expect(response?.status(), `${route.path} status`).toBe(200);
            if (route.name === "admin") {
              await expect(page.locator(".admin-form #passphrase")).toBeVisible();
            } else {
              await expect(page.locator("h1").first()).toBeVisible();
              // A dark shot must really be dark: no silent fallback to light (the admin branch above has no site theme).
              await page.waitForSelector(theme === "dark" ? ".usam-app.usam-dark" : ".usam-app.theme-light", { timeout: 10_000 });
            }
            await page.evaluate(() => document.fonts.ready);
            await page.screenshot({
              path: join(OUT_DIR, `${route.name}-${locale}-${theme}-${size.width}.png`),
              fullPage: true,
            });
          } finally {
            await context.close();
          }
        });
      }
    }
  }
}
