// LM-NF-21: /status shows what to do when a platform does not open and a
// support channel per platform, in English and Arabic, with no live-status badge.
import { test, expect } from "@playwright/test";

const BADGE = /all systems|operational|up and running/i;

test("status page: steps and one support link per platform (en)", async ({ page }) => {
  await page.goto("/status");
  const steps = page.getByRole("region", { name: "If a platform does not open" });
  await expect(steps.getByRole("listitem")).toHaveCount(5);
  const support = page.getByRole("region", { name: "Support for each platform" });
  const mails = support.locator("a[href^=\"mailto:support@usamif.com?subject=\"]");
  const opens = support.locator("a.product-link");
  const count = await opens.count();
  expect(count).toBeGreaterThan(0);
  await expect(mails).toHaveCount(count);
  const text = (await steps.innerText()) + " " + (await support.innerText());
  expect(text).not.toMatch(BADGE);
});

test("status page: Arabic steps and support links", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "usam-locale", value: "ar", url: baseURL }]);
  await context.addInitScript(() => { try { localStorage.setItem("usam-locale", "ar"); } catch {} });
  await page.goto("/status");
  const steps = page.getByRole("region", { name: "\u0625\u0630\u0627 \u0644\u0645 \u062a\u0641\u062a\u062d \u0627\u0644\u0645\u0646\u0635\u0629" });
  await expect(steps.getByRole("listitem")).toHaveCount(5);
  const support = page.getByRole("region", { name: "\u0627\u0644\u062f\u0639\u0645 \u0644\u0643\u0644 \u0645\u0646\u0635\u0629" });
  await expect(support.locator("a[href^=\"mailto:support@usamif.com?subject=\"]").first()).toBeVisible();
  const text = (await steps.innerText()) + " " + (await support.innerText());
  expect(text).not.toMatch(/\u064a\u0639\u0645\u0644 \u0628\u0634\u0643\u0644 \u0637\u0628\u064a\u0639\u064a|\u062c\u0645\u064a\u0639 \u0627\u0644\u0623\u0646\u0638\u0645\u0629/);
  await page.screenshot({ path: test.info().outputPath("status-ar.png"), fullPage: true });
});
