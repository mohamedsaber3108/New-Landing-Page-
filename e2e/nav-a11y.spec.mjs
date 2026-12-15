// LM-FE-08 section 3a: nav accessibility in a real browser. See e2e/playwright.config.mjs.
// Items 2 to 6 (disclosure, Escape and focus, focus leaving an item, hover then click, aria-current,
// tap outside), item 7 (new-tab note) and item 10 (phone menu reach at 320x568, header fit at 1081px,
// skip link target), in English and Arabic. Reduced motion keeps the home intro from playing.
import { test, expect } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const LOCALES = ["en", "ar"];
const NOTE = { en: "opens in a new tab", ar: "يفتح في تبويب جديد" };

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.84.0.${ipSeq}` });
});

/** Open a page in the given language and wait until React has attached to the nav (clicks do nothing before). */
async function go(page, context, baseURL, path, locale, size) {
  await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
  await page.setViewportSize(size);
  await page.goto(path);
  await page.waitForFunction(() => {
    const el = document.querySelector(".menu-button");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  });
}

const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };
const panelOf = (page, chevron) => chevron.getAttribute("aria-controls").then((id) => page.locator(`[id="${id}"]`));

for (const locale of LOCALES) {
  test.describe(`desktop menu (${locale})`, () => {
    test.beforeEach(async ({ page, context, baseURL }) => {
      await go(page, context, baseURL, "/", locale, DESKTOP);
    });

    test("K1: arrow is a disclosure button; no menu roles; click toggles aria-expanded", async ({ page }) => {
      await expect(page.locator(".site-header [role=menu], .site-header [role=menuitem], .site-header [aria-haspopup]")).toHaveCount(0);
      const chevron = page.locator(".nav-menu-chevron").first();
      const panel = await panelOf(page, chevron);
      await expect(chevron).toHaveAttribute("aria-expanded", "false");
      await expect(panel).toBeHidden();
      await chevron.click();
      await expect(chevron).toHaveAttribute("aria-expanded", "true");
      await expect(panel).toBeVisible();
      // Close with the keyboard: a second mouse visit re-opens by hover first, and K5 keeps that open.
      await chevron.press("Enter");
      await expect(chevron).toHaveAttribute("aria-expanded", "false");
    });

    test("K2: Escape closes the panel and returns focus to the arrow", async ({ page }) => {
      const chevron = page.locator(".nav-menu-chevron").first();
      const panel = await panelOf(page, chevron);
      await chevron.focus();
      await page.keyboard.press("Enter");
      await expect(chevron).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Tab");
      await expect(panel.locator("a").first()).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(chevron).toHaveAttribute("aria-expanded", "false");
      await expect(chevron).toBeFocused();
    });

    test("K4: focus moving to another top item closes the open panel", async ({ page }) => {
      const first = page.locator(".nav-menu-chevron").first();
      await first.focus();
      await page.keyboard.press("Enter");
      await expect(first).toHaveAttribute("aria-expanded", "true");
      await page.locator(".nav-menu-label").nth(1).focus();
      await expect(first).toHaveAttribute("aria-expanded", "false");
    });

    test("K5: a click on the arrow right after hover opened the panel keeps it open", async ({ page }) => {
      await page.mouse.move(0, 0);
      const item = page.locator(".nav-menu").first();
      const chevron = item.locator(".nav-menu-chevron");
      const panel = await panelOf(page, chevron);
      await item.hover();
      await expect(panel).toBeVisible();
      await chevron.click();
      await page.waitForTimeout(400);
      await expect(chevron).toHaveAttribute("aria-expanded", "true");
      await expect(panel).toBeVisible();
      await chevron.click(); // the second click closes it
      await expect(chevron).toHaveAttribute("aria-expanded", "false");
    });

    test("K6: aria-current on the current page (top label, panel link, footer)", async ({ page, context, baseURL }) => {
      await go(page, context, baseURL, "/for-individuals", locale, DESKTOP);
      await expect(page.locator('.nav-menu-label[href="/for-individuals"]')).toHaveAttribute("aria-current", "page");
      await expect(page.locator('.nav-menu-label[href="/government"]')).not.toHaveAttribute("aria-current", /.*/);
      await expect(page.locator('.footer-col a[href="/for-individuals"]')).toHaveAttribute("aria-current", "page");
      await expect(page.locator(".nav-menu-label[aria-current]")).toHaveCount(1);
      await go(page, context, baseURL, "/kids", locale, DESKTOP);
      await expect(page.locator('.nav-menu-item[href="/kids"]')).toHaveAttribute("aria-current", "page");
      await expect(page.locator('.footer-col a[href="/kids"]')).toHaveAttribute("aria-current", "page");
    });
  });

  test.describe(`phone menu (${locale})`, () => {
    test.beforeEach(async ({ page, context, baseURL }) => {
      await go(page, context, baseURL, "/about", locale, PHONE);
    });

    test("K2/M5: menu button has aria-controls; Escape closes and returns focus; a tap outside closes", async ({ page }) => {
      const button = page.locator(".menu-button");
      const menu = page.locator("#mobile-nav");
      await expect(button).toHaveAttribute("aria-controls", "mobile-nav");
      await expect(button).toHaveAttribute("aria-expanded", "false");
      await button.click();
      await expect(button).toHaveAttribute("aria-expanded", "true");
      await expect(menu).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(button).toBeFocused();
      await button.click();
      await expect(menu).toBeVisible();
      await page.mouse.click(4, PHONE.height - 40); // blank margin outside the header and menu
      await expect(menu).toHaveCount(0);
      await expect(button).toHaveAttribute("aria-expanded", "false");
    });

    test("K6 and M6: aria-current on the phone list; product links name the new tab", async ({ page, context, baseURL }) => {
      await go(page, context, baseURL, "/for-individuals", locale, PHONE);
      await page.locator(".menu-button").click();
      await expect(page.locator('.mobile-nav-head[href="/for-individuals"]')).toHaveAttribute("aria-current", "page");
      await page.locator(".mobile-nav-toggle").first().click();
      const external = page.locator('.mobile-nav-sublink[target="_blank"]').first();
      await expect(external).toContainText(NOTE[locale]);
      await go(page, context, baseURL, "/kids", locale, PHONE);
      await page.locator(".menu-button").click();
      await expect(page.locator('.mobile-nav-extra a[href="/kids"]')).toHaveAttribute("aria-current", "page");
    });
  });

  test(`M1/M6/F4: strip and footer product links have a name and the new-tab note (${locale})`, async ({ page, context, baseURL }) => {
    // 700 px is inside the 601-720 px band where the strip hides its names visually.
    await go(page, context, baseURL, "/", locale, { width: 700, height: 800 });
    const links = page.locator(".discovery-strip a");
    // Six products: USAM Languages and USAM Communities joined the strip and the footer Platforms column.
    await expect(links).toHaveCount(6);
    for (let i = 0; i < 6; i += 1) {
      await expect(links.nth(i)).toContainText(NOTE[locale]);
      await expect(links.nth(i)).toHaveAccessibleName(/Education|Career|Freelancing|Kids|Languages|Communities|تعليم|مهني|حر|أطفال|لغات|مجتمعات/);
    }
    // The column list has its own id since the footer became an accordion under 768px.
    const footer = page.locator("#footer-product-list a");
    await expect(footer).toHaveCount(6);
    for (let i = 0; i < 6; i += 1) await expect(footer.nth(i)).toContainText(NOTE[locale]);
  });
}

// ---- Item 10 ---------------------------------------------------------------------------------

for (const locale of LOCALES) {
  test(`10a: at 320x568 the whole phone menu can be reached (${locale})`, async ({ page, context, baseURL }) => {
    await go(page, context, baseURL, "/", locale, { width: 320, height: 568 });
    await page.locator(".menu-button").click();
    await page.locator(".mobile-nav-toggle").last().click(); // Ecosystem: the longest submenu (5 rows)
    const menu = page.locator("#mobile-nav");
    const box = await menu.boundingBox();
    expect(box.y + box.height, "menu bottom edge inside the 568 px window").toBeLessThanOrEqual(568);
    const last = page.locator(".mobile-nav-extra a").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await page.locator(".mobile-nav-section").first().locator(".mobile-nav-head").scrollIntoViewIfNeeded();
    await expect(page.locator(".mobile-nav-head").first()).toBeInViewport({ ratio: 1 });
  });

  test(`10b: at 1081x800 the header items stay inside the window and do not overlap (${locale})`, async ({ page, context, baseURL }) => {
    await go(page, context, baseURL, "/", locale, { width: 1081, height: 800 });
    const items = await page.evaluate(() => {
      const header = document.querySelector(".site-header");
      const h = header.getBoundingClientRect();
      const els = [header.firstElementChild, ...header.querySelectorAll(".nav-menu"), ...header.querySelectorAll(".nav-actions > *")];
      return {
        window: window.innerWidth,
        header: { top: h.top, bottom: h.bottom },
        boxes: els
          .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.className || el.tagName).toString().split(" ")[0], left: r.left, right: r.right, top: r.top, bottom: r.bottom }; })
          .filter((b) => b.right - b.left > 0),
      };
    });
    expect(items.boxes.length).toBeGreaterThanOrEqual(8);
    for (const b of items.boxes) {
      expect(b.left, `${b.name} left edge`).toBeGreaterThanOrEqual(0);
      expect(b.right, `${b.name} right edge`).toBeLessThanOrEqual(items.window);
      expect(b.top, `${b.name} top inside header`).toBeGreaterThanOrEqual(items.header.top - 1);
      expect(b.bottom, `${b.name} bottom inside header (no wrap)`).toBeLessThanOrEqual(items.header.bottom + 1);
    }
    for (let i = 0; i < items.boxes.length; i += 1) {
      for (let j = i + 1; j < items.boxes.length; j += 1) {
        const a = items.boxes[i];
        const b = items.boxes[j];
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        expect(overlapX, `${a.name} and ${b.name} overlap by ${overlapX}px`).toBeLessThanOrEqual(1);
      }
    }
    const over = await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
    expect(over, "no horizontal scroll").toBeLessThanOrEqual(1);
  });

  for (const path of ["/", "/about"]) {
    test(`10c: the skip link moves focus to the main content on ${path} (${locale})`, async ({ page, context, baseURL }) => {
      await go(page, context, baseURL, path, locale, DESKTOP);
      const skip = page.locator(".skip-link");
      await skip.focus();
      await expect(skip).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#main-content$/);
      await expect(page.locator("#main-content")).toBeFocused();
    });
  }
}

// R20 (PR 79 lows): the phone menu closes when focus leaves the header; the current
// page link is marked visibly; the skip link lands main below the sticky header.
test("phone menu closes on focus-out; current page is underlined; skip target clears the header", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + "/about");
    await page.waitForFunction(() => {
      const el = document.querySelector(".menu-button");
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
    });
    await page.locator(".menu-button").click();
    await expect(page.locator("#mobile-nav")).toBeVisible();
    await page.locator("#main-content a, #main-content button").first().focus();
    await expect(page.locator("#mobile-nav")).toHaveCount(0);
    await page.locator(".menu-button").click();
    const current = page.locator('#mobile-nav a[aria-current="page"]');
    await expect(current).toHaveCount(1);
    expect(await current.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain("underline");
    expect(await page.locator("#main-content").evaluate((el) => getComputedStyle(el).scrollMarginTop)).toBe("96px");
  } finally {
    await context.close();
  }
});
