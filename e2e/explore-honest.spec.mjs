// LM-NF-02 + LM-AI-01: Explore search finds real things for a synonym, and an empty result offers a next step.
// See e2e/playwright.config.mjs and e2e/nav-a11y.spec.mjs for the helpers this follows.
import { test, expect } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const LOCALES = ["en", "ar"];
// "programming" / "كود" are not in the entry text; they find the real Coding entry through the synonym list.
// "python" finds nothing (no course teaches it), so it shows the empty state.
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
  test(`a synonym finds a real result (${locale})`, async ({ page, context, baseURL }) => {
    await openExplore(page, context, baseURL, locale);
    await page.locator(".explore-search input").fill(locale === "ar" ? "كود" : "programming");
    const results = page.locator(".explore-result");
    await expect(results.first()).toBeVisible();
    expect(await results.count()).toBeGreaterThanOrEqual(1);
    await expect(page.locator(".explore-result h3", { hasText: FOUND[locale] }).first()).toBeVisible();
    await expect(page.locator(".explore-search .explore-next")).toHaveCount(0);
  });

  test(`python (no course) shows all real platforms with working links (${locale})`, async ({ page, context, baseURL }) => {
    await openExplore(page, context, baseURL, locale);
    await page.locator(".explore-search input").fill(locale === "ar" ? "بايثون" : "python");
    await expect(page.locator(".explore-search .state-art svg")).toBeVisible();
    await expect(page.locator(".explore-search .explore-status[role=status]")).toBeVisible();
    const alts = page.locator(".explore-alternatives a");
    await expect(alts).toHaveCount(6);
    await expect(page.locator(".explore-next-newtab")).toBeVisible();
    for (let i = 0; i < 6; i += 1) {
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

// R20 (PR 83 lows): a slow older answer never replaces a newer one; the result
// count is announced; one letter does not search; the box caps the length.
test("search: newest answer wins, count is announced, one letter waits, length is capped (en)", async ({ page, context, baseURL }) => {
  // Products only here: the Docs part of the search has its own test.
  await page.route("**/docs-search/*", (r) => r.abort());
  await page.route("**/api/v1/search?**", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    const result = (title) => ({ id: title, type: "product", productId: "edu", title, summary: "s", destination: "https://edu.usamif.com/" });
    if (q === "slow") await new Promise((r) => setTimeout(r, 1500));
    const results = q === "slow" ? [result("Old answer")] : [result("New answer A"), result("New answer B")];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { query: q, count: results.length, results } }) });
  });
  await openExplore(page, context, baseURL, "en");
  const box = page.locator(".explore-search input");
  await box.fill("s");
  await expect(page.locator(".explore-search").getByRole("status")).toHaveText("Type at least 2 letters.");
  await box.fill("slow");
  await page.waitForTimeout(400); // the slow request is now on its way
  await box.fill("fast");
  await expect(page.locator(".explore-result h3")).toHaveText(["New answer A", "New answer B"]);
  await expect(page.locator(".explore-search").getByRole("status")).toHaveText("2 results");
  await page.waitForTimeout(1600); // the old answer would have arrived by now
  await expect(page.locator(".explore-result h3")).toHaveText(["New answer A", "New answer B"]);
  expect(await box.getAttribute("maxlength")).toBe("100");
});

test("search API refuses a query over 100 characters", async ({ request }) => {
  const res = await request.get(`/api/v1/search?q=${"a".repeat(101)}`);
  expect(res.status()).toBe(422);
  expect((await request.get(`/api/v1/search?q=${"a".repeat(100)}`)).status()).toBe(200);
});
