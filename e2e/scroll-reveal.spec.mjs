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

test("keyboard: a focused link is never inside a hidden section", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator(sections).last()).toHaveAttribute("data-reveal", "hidden");
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      const sec = el && el.closest("[data-reveal]");
      return sec ? sec.getAttribute("data-reveal") : "none";
    });
    expect(state, `focus after Tab ${i + 1}`).not.toBe("hidden");
  }
});

test("a #hash link to a lower section shows it at once", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.goto("/#packages");
  const target = page.locator("#packages");
  expect(await target.getAttribute("data-reveal")).not.toBe("hidden");
  await expect.poll(() => target.evaluate((el) => getComputedStyle(el.closest("section")).opacity)).toBe("1");
});

test("print shows every section", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator(sections).last()).toHaveAttribute("data-reveal", "hidden");
  await page.emulateMedia({ media: "print" });
  const faded = await page.locator(sections).evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== "1").length);
  expect(faded).toBe(0);
});

test("no section inside a section is ever marked", async ({ page }) => {
  await page.goto("/");
  const nested = await page.locator("#main-content section section[data-reveal]").count();
  expect(nested).toBe(0);
});

test("first load of /#packages in a fresh page: the target is never hidden", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, extraHTTPHeaders: { "X-Real-IP": "10.82.2.1" } });
  const page = await context.newPage();
  await page.goto("/#packages");
  await page.waitForLoadState("load");
  const state = await page.locator("#packages").evaluate((el) => {
    const sec = el.closest("[data-reveal]");
    return sec ? sec.getAttribute("data-reveal") : "none";
  });
  expect(state).not.toBe("hidden");
  await context.close();
});
