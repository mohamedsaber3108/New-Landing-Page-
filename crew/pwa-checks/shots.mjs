import { chromium } from "playwright-core";
const out = process.env.OUT;
const base = "http://127.0.0.1:8787";
const browser = await chromium.launch({ executablePath: process.env.HOME + "/.cache/ms-playwright/chromium-1194/chrome-linux/chrome", args: ["--no-sandbox"] });
const results = {};
for (const [name, w, h] of [["1280", 1280, 800], ["1024", 1024, 800], ["768", 768, 900], ["390", 390, 844]]) {
  for (const [lang, theme] of [["en", "light"], ["en", "dark"], ["ar", "light"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: lang === "ar" ? "ar" : "en-US", reducedMotion: "reduce" });
    await ctx.addCookies([{ name: "usam-locale", value: lang, url: base }]);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript((t) => { try { localStorage.setItem("usam-theme", t); localStorage.setItem("theme", t); } catch {} }, theme);
    await page.goto(base + "/about", { waitUntil: "networkidle" });
    if (theme === "dark") {
      const btn = page.locator('button[aria-label*="theme" i], button[aria-label*="dark" i], button[aria-label*="الوضع"]').first();
      if (await btn.count()) await btn.click().catch(() => {});
    }
    const footer = page.locator("footer.site-footer");
    await footer.scrollIntoViewIfNeeded();
    if (w <= 768) {
      for (const b of await page.locator(".footer-col-toggle").all()) await b.click();
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(300);
    const file = `${out}/footer-${lang}-${theme}-${name}.png`;
    await footer.screenshot({ path: file });
    const metrics = await page.evaluate(() => ({ stripLinks: document.querySelectorAll(".discovery-strip a").length, scrollW: document.documentElement.scrollWidth, innerW: innerWidth, cols: getComputedStyle(document.querySelector(".footer-columns")).gridTemplateColumns.split(" ").length, dir: document.querySelector(".usam-app")?.getAttribute("dir"), theme: document.querySelector(".usam-app")?.className.match(/theme-\w+/)?.[0] }));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(".discovery-strip").screenshot({ path: `${out}/strip-${lang}-${theme}-${name}.png` });
    results[`${lang}-${theme}-${name}`] = { ...metrics, errors, file };
    await ctx.close();
  }
}
console.log(JSON.stringify(results, null, 1));
await browser.close();
