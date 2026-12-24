// Landing upgrade, phase 2: the longer pages work in a real browser.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["about", "for-individuals", "for-talent", "kids", "how-it-works", "trust", "guide", "ecosystem", "faq"];
for (const locale of ["en", "ar"]) for (const slug of PAGES) {
  test(`/${slug} (${locale}): no sideways scroll at 390, no serious axe finding`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${slug}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`)).toEqual([]);
  });
}

test("the guide page and the drawer give the same answer", async ({ page }) => {
  await page.goto("/guide");
  for (const said of ["I want to speak English", "find me a job"]) {
    await page.locator(".guide-page textarea").fill(said);
    await page.locator(".guide-page button[type=submit]").click();
    const here = await page.locator(".guide-page .guide-answer h3").innerText();
    await page.locator("header .guide-trigger").click();
    const dialog = page.locator("[role=dialog].guide-dialog");
    await dialog.locator("#usam-goal").fill(said);
    await dialog.locator("button[type=submit]").click();
    expect(await dialog.locator(".guide-answer h3").innerText()).toBe(here);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
});

test("Explore finds Docs, and loads the Docs index only after typing", async ({ page }) => {
  const asked = [];
  page.on("request", (r) => { if (r.url().includes("/docs-search/")) asked.push(r.url()); });
  await page.goto("/explore");
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  await page.locator('.explore-search input[type="search"]').fill("milestone");
  await expect(page.locator(".explore-more-docs a").first()).toHaveAttribute("href", /^\/docs\//);
  expect(asked).toHaveLength(1);
});
