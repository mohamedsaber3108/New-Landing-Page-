// LND-FE-03 in a real browser: lower home sections rise in on scroll; the
// hero never animates; reduced motion and Back keep everything visible.
import { test, expect } from "@playwright/test";

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.82.0.${ipSeq}` });
});

const sections = "#main-content section";

for (const locale of ["en", "ar"]) {
  test(`home sections reveal on scroll (${locale})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const hero = page.locator(sections).first();
    await expect(hero).toBeVisible();
    expect(await hero.getAttribute("data-reveal")).toBeNull();
    const last = page.locator(sections).last();
    await expect(last).toHaveAttribute("data-reveal", "hidden");
    await last.scrollIntoViewIfNeeded();
    await expect(last).toHaveAttribute("data-reveal", "shown");
    await expect.poll(() => last.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  });
}

test("reduced motion: nothing is hidden or moved", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", baseURL, extraHTTPHeaders: { "X-Real-IP": "10.82.1.1" } });
  const page = await context.newPage();
  await page.goto("/");
  expect(await page.locator("[data-reveal]").count()).toBe(0);
  await context.close();
});

test("Back to home after scrolling: sections stay visible", async ({ page }) => {
  await page.goto("/");
  const last = page.locator(sections).last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-reveal", "shown");
  await page.goto("/about");
  await page.goBack();
  await expect(page.locator(sections).last()).toBeAttached();
  const hidden = await page.locator(sections).evaluateAll((els) =>
    els.filter((el) => el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight && getComputedStyle(el).opacity !== "1").length,
  );
  expect(hidden, "sections on screen after Back are fully visible").toBe(0);
});
