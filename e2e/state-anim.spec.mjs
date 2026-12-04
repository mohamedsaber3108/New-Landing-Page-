// LM-FE-14: the empty-state art on /explore is decorative and does not run under reduced motion.
// See e2e/playwright.config.mjs and e2e/nav-a11y.spec.mjs for the helpers this follows.
import { test, expect } from "@playwright/test";

const LOCALES = ["en", "ar"];

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.85.0.${ipSeq}` });
});

/** Search for something that matches nothing; wait until React has attached to the input first. */
async function searchNothing(page, context, baseURL, locale) {
  await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
  await page.goto("/explore");
  await page.waitForFunction(() => {
    const el = document.querySelector(".explore-search input");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  });
  await page.locator(".explore-search input").fill("zzqxwvkjh");
  await expect(page.locator(".explore-search .state-art svg")).toBeVisible();
}

const running = (page) =>
  page.evaluate(() =>
    document.querySelector(".explore-search .state-anim").getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
  );

test.describe("reduced motion", () => {
  for (const locale of LOCALES) {
    // An explicit context with reduced motion (as scroll-reveal.spec.mjs does), plus emulateMedia,
    // so the setting cannot depend on how test.use options reach the context.
    test(`empty art is aria-hidden and has no running animation (${locale})`, async ({ browser, baseURL }) => {
      ipSeq += 1;
      const context = await browser.newContext({ baseURL, reducedMotion: "reduce", extraHTTPHeaders: { "X-Real-IP": `10.85.1.${ipSeq}` } });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
      await searchNothing(page, context, baseURL, locale);
      await expect(page.locator(".explore-search .state-art")).toHaveAttribute("aria-hidden", "true");
      await expect(page.locator(".explore-search .state-anim")).toHaveAttribute("aria-hidden", "true");
      await expect(page.locator(".explore-search .explore-status[role=status]")).toBeVisible();
      expect(await running(page)).toBe(0);
      const total = await page.evaluate(() => document.querySelector(".explore-search .state-anim").getAnimations({ subtree: true }).length);
      expect(total).toBe(0);
      await context.close();
    });
  }
});

test.describe("normal motion", () => {
  test.use({ reducedMotion: "no-preference" });
  test("empty art plays once and every part finishes in under 1 s", async ({ page, context, baseURL }) => {
    await searchNothing(page, context, baseURL, "en");
    const ends = await page.evaluate(async () => {
      const list = document.querySelector(".explore-search .state-anim").getAnimations({ subtree: true });
      await Promise.all(list.map((a) => a.finished));
      return list.map((a) => a.effect.getComputedTiming().endTime);
    });
    for (const end of ends) expect(end).toBeLessThan(1000);
  });
});
