// Order 017 full Arabic in a real browser: states the server never renders
// (Ask USAM panel, cookie settings, mobile menu, form errors) show no English
// in Arabic. Same rule as the unit guard: e2e/arabic-rule.mjs.
import { test, expect } from "@playwright/test";
import { ALLOWED, ATTRS } from "./arabic-rule.mjs";

let ipSeq = 0;
test.beforeEach(async ({ context, baseURL }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.81.0.${ipSeq}` });
  await context.addCookies([{ name: "usam-locale", value: "ar", url: baseURL }]);
  await context.addInitScript(() => { try { localStorage.setItem("usam-locale", "ar"); } catch {} });
});

// Visible text and labels under `selector` that still hold English.
async function englishLeft(page, selector) {
  return page.evaluate(({ selector, allowed, attrs }) => {
    const res = allowed.map(([src, flags]) => new RegExp(src, flags));
    const bad = (t) => { let s = t; for (const re of res) s = s.replace(re, " "); return /[A-Za-z]{2,}/.test(s); };
    const out = [];
    for (const root of document.querySelectorAll(selector)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const n = walker.currentNode;
        const p = n.parentElement;
        const t = (n.textContent || "").trim();
        if (!t || !p || p.closest("script,style,svg,[lang=en]")) continue;
        if (p.checkVisibility && !p.checkVisibility()) continue;
        if (bad(t)) out.push(t);
      }
      for (const el of [root, ...root.querySelectorAll("*")]) {
        if (el.closest("[lang=en]")) continue;
        for (const a of attrs) { const v = el.getAttribute(a); if (v && bad(v)) out.push(a + "=" + v); }
      }
    }
    return out;
  }, { selector, allowed: ALLOWED.map((re) => [re.source, re.flags]), attrs: ATTRS });
}

test("Arabic home: page, Ask USAM panel and cookie settings have no English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  expect(await englishLeft(page, "body"), "home").toEqual([]);
  await expect(page).toHaveTitle("يوزام — تعلّم، تطوّر، اكسب");
  await expect(page.locator("meta[property=\"og:locale\"]")).toHaveAttribute("content", "ar_AR");

  await page.locator("button.guide-trigger").click();
  const guide = page.locator("[role=\"dialog\"].guide-dialog");
  await expect(guide).toBeVisible();
  expect(await englishLeft(page, "[role=\"dialog\"].guide-dialog"), "Ask USAM panel").toEqual([]);
  await page.keyboard.press("Escape");
  await expect(guide).toBeHidden();

  await page.locator(".footer-cookie-btn").click();
  const cookies = page.locator(".cookie-modal[role=\"dialog\"]");
  await expect(cookies).toBeVisible();
  expect(await englishLeft(page, ".cookie-modal"), "cookie settings").toEqual([]);
});

test("Arabic mobile menu at 360px has no English", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.locator(".menu-button").click();
  await expect(page.locator(".mobile-nav")).toBeVisible();
  const toggles = page.locator(".mobile-nav button[aria-expanded]");
  if (await toggles.count()) await toggles.first().click();
  expect(await englishLeft(page, ".mobile-nav"), "mobile menu").toEqual([]);
});

test("Arabic contact form errors have no English", async ({ page }) => {
  await page.goto("/contact");
  const form = page.locator("section.lead-form form");
  await expect(form).toBeVisible();
  await form.locator("[type=\"submit\"]").click();
  await expect(page.locator(".lead-error[role=\"alert\"]")).toBeVisible();
  expect(await englishLeft(page, "main"), "contact page with errors").toEqual([]);
});

test("Arabic pages load the self-hosted Arabic fonts; English pages fetch at most the body file", async ({ page, browser, baseURL }) => {
  const fontUrls = [];
  page.on("request", (r) => { if (r.resourceType() === "font") fontUrls.push(new URL(r.url()).host + new URL(r.url()).pathname); });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check("700 16px \"Noto Kufi Arabic\"", "\u0646\u0635"))).toBe(true);
  expect(await page.evaluate(() => document.fonts.check("400 16px \"Noto Sans Arabic\"", "\u0646\u0635"))).toBe(true);
  expect(fontUrls.length).toBeGreaterThan(0);
  const host = new URL(baseURL).host;
  expect(fontUrls.every((u) => u.startsWith(host + "/fonts/"))).toBe(true);

  const en = await browser.newContext({ baseURL, extraHTTPHeaders: { "X-Real-IP": "10.81.9.1" } });
  const p2 = await en.newPage();
  const enFonts = [];
  p2.on("request", (r) => { if (r.resourceType() === "font") enFonts.push(r.url()); });
  await p2.goto("/");
  await p2.evaluate(() => document.fonts.ready);
  // The English page shows one Arabic word (the language switch), so at most the
  // small body file may load; the heading font never does.
  expect(enFonts.filter((u) => u.includes("/fonts/noto-kufi")), "English home must not download the Arabic heading font").toEqual([]);
  expect(enFonts.filter((u) => u.includes("/fonts/noto-")).length).toBeLessThanOrEqual(1);
  await en.close();
});
