// Landing upgrade, phase 1: Arabic headings, the guide button and the first-visit language offer.
import { test, expect } from "@playwright/test";

for (const width of [390, 1280]) for (const slug of ["about", "kids", "explore"]) {
  test(`Arabic heading clears its label and has line space (/${slug}, ${width})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "usam-locale", value: "ar", url: baseURL }]);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${slug}`);
    const m = await page.evaluate(() => {
      const h = document.querySelector(".page-hero h1"), s = document.querySelector(".page-hero > span");
      const cs = getComputedStyle(h);
      return { ratio: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize), gap: h.getBoundingClientRect().top - s.getBoundingClientRect().bottom, over: document.documentElement.scrollWidth - innerWidth };
    });
    expect(m.ratio).toBeGreaterThanOrEqual(1.2);
    expect(m.gap).toBeGreaterThanOrEqual(0);
    expect(m.over).toBeLessThanOrEqual(0);
  });
}

test("one guide button is always in reach, never two", async ({ page }) => {
  for (const width of [390, 700, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/pricing");
    const shown = await page.evaluate(() => ["header .guide-trigger", ".ai-connector"].filter((q) => { const e = document.querySelector(q); return e && getComputedStyle(e).display !== "none"; }).length);
    expect(shown, String(width)).toBe(1);
  }
});

test.describe("Arabic browser", () => {
  test.use({ locale: "ar-EG", storageState: { cookies: [], origins: [] } });
  test("is offered Arabic once, and the answer is kept", async ({ page }) => {
    await page.goto("/about");
    const bar = page.locator(".language-offer");
    await expect(bar).toBeVisible();
    await bar.getByRole("button", { name: "نعم" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(bar).toHaveCount(0);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(bar).toHaveCount(0);
  });
  test("Continue in English is kept too", async ({ page }) => {
    await page.goto("/about");
    await page.locator(".language-offer button.is-quiet").click();
    await page.reload();
    await expect(page.locator(".language-offer")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("English browser", () => {
  test.use({ locale: "en-US", storageState: { cookies: [], origins: [] } });
  test("never sees the offer", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator(".language-offer")).toHaveCount(0);
  });
});
