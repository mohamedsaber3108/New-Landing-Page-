// LM-NF-02 + LM-AI-01: Explore search finds real things for a synonym, and an empty result offers a next step.
// See e2e/playwright.config.mjs and e2e/nav-a11y.spec.mjs for the helpers this follows.
import { test, expect } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const LOCALES = ["en", "ar"];
// "python" is not in any course text; it finds the real Coding entry through the synonym list.
const FOUND = { en: "Coding", ar: "البرمجة" };
const HONEST = { en: /not a live AI conversation/, ar: /ليس محادثة ذكاء اصطناعي حية/ };

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.86.0.${ipSeq}` });
});

/** Open /explore in the given language and wait until React has attached to the search box. */
async function openExplore(page, context, baseURL, locale) {
  await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
  await page.goto("/explore");
  await page.waitForFunction(() => {
    const el = document.querySelector(".explore-search input");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  });
}

for (const locale of LOCALES) {
  test(`python finds a real result (${locale})`, async ({ page, context, baseURL }) => {
    await openExplore(page, context, baseURL, locale);
    await page.locator(".explore-search input").fill(locale === "ar" ? "بايثون" : "python");
    const results = page.locator(".explore-result");
    await expect(results.first()).toBeVisible();
    expect(await results.count()).toBeGreaterThanOrEqual(1);
    await expect(page.locator(".explore-result h3", { hasText: FOUND[locale] }).first()).toBeVisible();
    await expect(page.locator(".explore-search .explore-next")).toHaveCount(0);
  });

  test(`a nonsense query shows real alternatives with working links (${locale})`, async ({ page, context, baseURL }) => {
    await openExplore(page, context, baseURL, locale);
    await page.locator(".explore-search input").fill("zzqxwvkjh");
    await expect(page.locator(".explore-search .state-art svg")).toBeVisible();
    await expect(page.locator(".explore-search .explore-status[role=status]")).toBeVisible();
    const alts = page.locator(".explore-alternatives a");
    await expect(alts).toHaveCount(3);
    for (let i = 0; i < 3; i += 1) {
      await expect(alts.nth(i)).toHaveAttribute("href", new RegExp(`^https://[a-z-]+\\.usamif\\.com/\\?from=usam&lang=${locale}$`));
    }
    // The guide button opens the drawer, which says it is not live AI.
    await page.locator(".explore-next button").click();
    const dialog = page.locator("[role=dialog]");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(HONEST[locale]);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    // The contact link navigates.
    await page.locator('.explore-next a[href="/contact"]').click();
    await expect(page).toHaveURL(/\/contact$/);
  });
}
