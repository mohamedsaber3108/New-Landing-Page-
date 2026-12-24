// LND-FE-04 in a real browser: the 5-second home intro plays once per visit,
// can be skipped by button or Esc, never under reduced motion, no layout shift.
import { test, expect } from "@playwright/test";

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.83.0.${ipSeq}` });
});

const intro = (page) => page.evaluate(() => document.documentElement.getAttribute("data-intro"));

test("plays on a fresh visit, h1 stays visible, ends by itself after about 5 s", async ({ page }) => {
  await page.addInitScript(() => {
    window.__lcp = 0;
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    window.__cls = 0;
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  expect(await intro(page)).toBe("play");
  expect(await page.locator(".hero-reframe h1").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await expect(page.locator("button.intro-skip")).toBeVisible();
  await expect.poll(() => intro(page), { timeout: 8000 }).toBe("done");
  await expect(page.locator("button.intro-skip")).toHaveCount(0);
  expect(await page.evaluate(() => window.__cls), "layout shift during the intro").toBeLessThan(0.1);
  expect(await page.evaluate(() => window.__lcp), "largest contentful paint (ms)").toBeLessThan(1500);
});

test("Skip button ends it at once (Arabic label)", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "usam-locale", value: "ar", url: baseURL }]);
  await page.goto("/");
  const skip = page.locator("button.intro-skip");
  await expect(skip).toHaveAccessibleName("تخطي المقدمة");
  await expect(skip.locator("kbd")).toHaveText("Esc");
  await skip.click();
  expect(await intro(page)).toBe("done");
  await expect(skip).toHaveCount(0);
  const faded = await page.locator(".hero-reframe *").evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== "1").length);
  expect(faded).toBe(0);
});

test("Esc ends it", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("button.intro-skip")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await intro(page)).toBe("done");
});

test("not again on reload or when coming back from another page", async ({ page }) => {
  await page.goto("/");
  expect(await intro(page)).toBe("play");
  await page.reload();
  expect(await intro(page)).toBeNull();
  await page.goto("/about");
  await page.locator("a[href=\"/\"]").first().click();
  await page.waitForURL(/\/$/);
  expect(await intro(page)).toBeNull();
});

test("reduced motion: never plays", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", baseURL, extraHTTPHeaders: { "X-Real-IP": "10.83.1.1" } });
  const page = await context.newPage();
  await page.goto("/");
  expect(await intro(page)).toBeNull();
  await expect(page.locator("button.intro-skip")).toHaveCount(0);
  await context.close();
});

for (const locale of ["en", "ar"]) {
  test(`Skip button does not cover the Ask USAM button (${locale})`, async ({ page, context, baseURL }) => {
    // The floating button shows on phones only; wider screens have the header button.
    await page.setViewportSize({ width: 390, height: 844 });
    await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
    await page.goto("/");
    const a = await page.locator("button.intro-skip").boundingBox();
    const b = await page.locator(".ai-connector").first().boundingBox();
    expect(a && b, "both buttons on screen").toBeTruthy();
    const overlap = !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    expect(overlap).toBe(false);
    expect(a.height).toBeGreaterThanOrEqual(44);
  });
}

test("Skip is first in tab order; the next Tab ends the intro, so focus never lands on a control still fading in", async ({ page }) => {
  await page.goto("/");
  expect(await intro(page)).toBe("play");
  await page.keyboard.press("Tab");
  await expect(page.locator("button.intro-skip")).toBeFocused();
  await expect(page.locator("button.intro-skip")).toHaveAttribute("aria-keyshortcuts", "Escape");
  expect(await intro(page)).toBe("play");
  await page.keyboard.press("Tab");
  expect(await intro(page)).toBe("done");
  const faded = await page.locator(".hero-reframe *").evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== "1").length);
  expect(faded).toBe(0);
});

test("320 px: a cookie banner has priority, the Skip button moves clear of it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  expect(await intro(page)).toBe("play");
  await expect(page.locator("button.intro-skip")).toBeVisible();
  // The real banner shows only when optional tech exists (none today): add one with the real
  // class, outside the React root and after hydration, so React does not redo the page.
  await page.evaluate(() => {
    const b = document.createElement("div");
    b.className = "cookie-banner";
    b.innerHTML = "<div class=cookie-banner-inner><div class=cookie-banner-text><strong>Cookies</strong><p>Test banner with two lines of text to give it a real height on a small screen.</p></div></div>";
    document.body.appendChild(b);
  });
  const a = await page.locator("button.intro-skip").boundingBox();
  const b = await page.locator(".cookie-banner").boundingBox();
  expect(a && b).toBeTruthy();
  const overlap = !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
  expect(overlap, "Skip covers the cookie banner").toBe(false);
  expect(a.x + a.width).toBeLessThanOrEqual(320);
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollW).toBeLessThanOrEqual(320);
});

test("the boot script carries the page CSP nonce (PR #43)", async ({ page }) => {
  const res = await page.goto("/");
  const h = res.headers();
  const nonce = /'nonce-([^']+)'/.exec(h["content-security-policy"] ?? h["content-security-policy-report-only"] ?? "")?.[1];
  const boot = page.locator("script#usam-intro-boot");
  await expect(boot).toHaveCount(1);
  if (nonce) expect(await boot.evaluate((el) => el.nonce)).toBe(nonce);
});
