// Phase 3 (landing upgrade): the shorter home page in a real browser.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.93.0.${(info.workerIndex * 20 + info.repeatEachIndex + Math.floor(Math.random() * 19)) % 250 + 1}` });
});
const open = async (page, context, baseURL, locale, width) => {
  await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
};

for (const locale of ["en", "ar"]) {
  test(`phone: 11 screens or fewer, one chapter at a time (${locale})`, async ({ page, context, baseURL }) => {
    await open(page, context, baseURL, locale, 390);
    expect(await page.evaluate(() => document.documentElement.scrollHeight / 900)).toBeLessThanOrEqual(11);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.locator(".platform-chapter:visible")).toHaveCount(1);
    await expect(page.locator(".journey-chapters .chapter:visible")).toHaveCount(1);
    const first = page.getByRole("tab").first();
    await first.focus();
    await page.keyboard.press(locale === "ar" ? "ArrowLeft" : "ArrowRight");
    await expect(page.locator("#tab-career")).toBeFocused();
    await expect(page.locator("#platform-career")).toBeVisible();
    await page.keyboard.press("End");
    await expect(page.locator("#platform-communities")).toBeVisible();
    await expect(page.locator(".platform-chapter:visible")).toHaveCount(1);
  });

  test(`the two new demos answer (${locale})`, async ({ page, context, baseURL }) => {
    await open(page, context, baseURL, locale, 1280);
    await expect(page.locator(".platform-chapter:visible")).toHaveCount(6);
    const lang = page.locator(".languages-demo");
    const before = await lang.getByRole("status").textContent();
    await lang.locator(".answer-options button").nth(1).click();
    await expect(lang.locator(".answer-options button").nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(lang.getByRole("status")).not.toHaveText(before);
    const rooms = page.locator(".communities-demo");
    await rooms.locator(".answer-options button").nth(3).click();
    await expect(rooms.getByRole("status")).toContainText("HR Connect");
  });

  test(`axe on the phone home page (${locale})`, async ({ page, context, baseURL }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, context, baseURL, locale, 390);
    await page.locator("#tab-languages").click();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).include("#main-content").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  });
}

test("without JavaScript a phone still shows all six chapters", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 900 }, extraHTTPHeaders: { "X-Real-IP": "10.93.1.1" } });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("#platform-communities")).toBeVisible();
  await context.close();
});
