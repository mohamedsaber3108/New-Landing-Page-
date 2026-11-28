// O17-LOGO in a real browser: the shared USAM logo loads on every kind of
// page, keeps its box from first paint (width/height set), stays visible in
// dark mode, shows on /admin, and axe finds no critical/serious issue on it.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.79.0.${ipSeq}` });
});

async function logoBox(locator) {
  return locator.evaluate((img) => {
    const r = img.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), loaded: img.complete && img.naturalWidth > 0, alt: img.alt };
  });
}

for (const path of ["/", "/about", "/contact", "/kids"]) {
  test(`logo in header and footer on ${path}: loaded, sized, no shift, axe clean`, async ({ page }) => {
    // Read the header box as soon as the HTML is parsed, before images load.
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const header = page.locator(".site-header a.usam-logo-nav img");
    const early = await header.evaluate((img) => [Math.round(img.getBoundingClientRect().width), Math.round(img.getBoundingClientRect().height)]);
    await page.waitForLoadState("load");
    const late = await logoBox(header);
    expect([late.w, late.h], "header logo box unchanged after load (no layout shift)").toEqual(early);
    expect(late).toEqual({ w: 86, h: 48, loaded: true, alt: "USAM" });
    await expect(page.locator(".site-header a.usam-logo-nav")).toHaveAttribute("aria-label", "USAM home");

    const footer = page.locator(".footer-brand .usam-logo-full img");
    await footer.scrollIntoViewIfNeeded();
    await expect.poll(async () => (await logoBox(footer)).loaded).toBe(true);
    expect(await logoBox(footer)).toMatchObject({ w: 81, h: 44, alt: "USAM" });

    const { violations } = await new AxeBuilder({ page }).include(".site-header").include(".footer-brand").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(bad.map((v) => `${v.id} (${v.impact})`), "axe critical/serious on header + footer logo").toEqual([]);
  });
}

/**
 * Real pixels: screenshot the logo as the page paints it (blend and filter
 * included), then read the screenshot in the page. The darkest and brightest
 * 5% of pixels give the stroke and background luminance (0-1).
 */
async function paintedLuma(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const png = (await locator.screenshot({ animations: "disabled" })).toString("base64");
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const l = [];
    for (let i = 0; i < d.length; i += 4) l.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255);
    l.sort((a, b) => a - b);
    const n = Math.max(1, Math.floor(l.length * 0.05));
    const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
    return { dark: +avg(l.slice(0, n)).toFixed(3), light: +avg(l.slice(-n)).toFixed(3) };
  }, png);
}

const HEADER = ".site-header a.usam-logo-nav img";
const FOOTER = ".footer-brand .usam-logo-full img";

test("light and dark: header and footer logo strokes contrast with the real background", async ({ page }) => {
  await page.goto("/");
  for (const sel of [HEADER, FOOTER]) {
    const { dark, light } = await paintedLuma(page, page.locator(sel));
    console.log(`light ${sel}: stroke ${dark} background ${light}`);
    expect(dark, `light ${sel}: strokes black`).toBeLessThan(0.2);
    expect(light, `light ${sel}: no white box, page background shows`).toBeGreaterThan(0.85);
  }
  await page.locator("button.icon-button").first().click();
  await expect(page.locator(".usam-app.usam-dark")).toBeVisible();
  for (const sel of [HEADER, FOOTER]) {
    const { dark, light } = await paintedLuma(page, page.locator(sel));
    console.log(`dark ${sel}: background ${dark} stroke ${light}`);
    expect(light, `dark ${sel}: strokes white`).toBeGreaterThan(0.8);
    expect(dark, `dark ${sel}: no white box, dark background shows`).toBeLessThan(0.15);
    expect(await page.locator(sel).evaluate((el) => getComputedStyle(el).mixBlendMode)).toBe("screen");
  }
});

test("forced colours (High Contrast): logo keeps black strokes on its own white box, light and dark", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") {
      await page.locator("button.icon-button").first().click();
      await expect(page.locator(".usam-app.usam-dark")).toBeVisible();
    }
    for (const sel of [HEADER, FOOTER]) {
      const style = await page.locator(sel).evaluate((el) => { const s = getComputedStyle(el); return { blend: s.mixBlendMode, filter: s.filter, bg: s.backgroundColor }; });
      expect(style, `${theme} ${sel}`).toEqual({ blend: "normal", filter: "none", bg: "rgb(255, 255, 255)" });
      const { dark, light } = await paintedLuma(page, page.locator(sel));
      expect(light - dark, `${theme} ${sel}: strokes visible (contrast)`).toBeGreaterThan(0.7);
    }
  }
});

test("logo home link keeps language and theme, and Back/Forward work around it", async ({ page }) => {
  await page.goto("/about");
  await page.locator(".locale-button").click();
  await page.locator("button.icon-button").first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".usam-app.usam-dark")).toBeVisible();
  const logo = page.locator(".site-header a.usam-logo-nav");
  await expect(logo).toHaveAttribute("aria-label", "الصفحة الرئيسية لـ USAM");
  await logo.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator(".usam-app.usam-dark.locale-ar")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".usam-app.usam-dark.locale-ar")).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".usam-app.usam-dark.locale-ar")).toBeVisible();
});

test("/admin shell header shows the logo", async ({ page }) => {
  await page.goto("/admin");
  const img = page.locator(".admin-header .usam-logo-nav img");
  await expect(img).toBeVisible();
  expect(await logoBox(img)).toEqual({ w: 64, h: 36, loaded: true, alt: "USAM" });
});
