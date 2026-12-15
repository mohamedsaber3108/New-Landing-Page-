// R20 review lows that need a browser: row 77 (header at the 721 and 1080 px edges)
// and row 79 (nothing stays hidden after load when the visitor asks for reduced motion).
import { test, expect } from "@playwright/test";

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.84.0.${ipSeq}` });
});

for (const locale of ["en", "ar"]) {
  for (const [width, phoneMenu] of [[721, true], [1080, true], [1081, false]]) {
    test(`header at ${width}px (${locale}): one row, no overflow, ${phoneMenu ? "menu button" : "desktop nav"}`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ viewport: { width, height: 800 } });
      try {
        await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
        const page = await context.newPage();
        await page.goto(baseURL + "/about");
        const header = page.locator(".site-header");
        const box = await header.boundingBox();
        expect(box?.height ?? 0, "header stays one row").toBeLessThanOrEqual(90);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "no sideways scroll").toBe(true);
        await expect(page.locator(".menu-button")).toBeVisible({ visible: phoneMenu });
        await expect(page.locator(".site-header .desktop-nav")).toBeVisible({ visible: !phoneMenu });
        const out = await page.evaluate(() => [...document.querySelectorAll(".site-header .nav-actions > *")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.left < 0 || r.right > window.innerWidth + 0.5);
        }).length);
        expect(out, "header buttons inside the window").toBe(0);
      } finally {
        await context.close();
      }
    });
  }
}

for (const path of ["/", "/about", "/how-it-works"]) {
  test(`reduced motion: no section stays hidden after load (${path})`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });
    try {
      const page = await context.newPage();
      await page.goto(baseURL + path, { waitUntil: "networkidle" });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      const hidden = await page.evaluate(() => [...document.querySelectorAll("main section, main article")].filter((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return r.height > 0 && (Number(s.opacity) < 0.99 || s.visibility === "hidden");
      }).map((el) => el.className || el.tagName));
      expect(hidden, "sections hidden under reduced motion").toEqual([]);
    } finally {
      await context.close();
    }
  });
}
