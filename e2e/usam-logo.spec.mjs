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

test("dark mode: logo turns white on the dark header (invert + screen)", async ({ page }) => {
  await page.goto("/");
  const img = page.locator(".site-header a.usam-logo-nav img");
  expect(await img.evaluate((el) => getComputedStyle(el).mixBlendMode)).toBe("multiply");
  await page.locator("button.icon-button").first().click();
  await expect(page.locator(".usam-app.theme-dark")).toBeVisible();
  const style = await img.evaluate((el) => ({ filter: getComputedStyle(el).filter, blend: getComputedStyle(el).mixBlendMode }));
  expect(style).toEqual({ filter: "invert(1)", blend: "screen" });
  // Pixel check: draw the PNG with the same filter; the strokes must come out white.
  const lum = await page.evaluate(async () => {
    const el = document.querySelector(".site-header a.usam-logo-nav img");
    const c = document.createElement("canvas");
    c.width = el.naturalWidth; c.height = el.naturalHeight;
    const ctx = c.getContext("2d");
    ctx.filter = "invert(1)";
    ctx.drawImage(el, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 200) bright += 1;
    return bright / (d.length / 4);
  });
  // After invert the strokes are white; at least some share of pixels must be bright.
  expect(lum).toBeGreaterThan(0.1);
});

test("/admin shell header shows the logo", async ({ page }) => {
  await page.goto("/admin");
  const img = page.locator(".admin-header .usam-logo-nav img");
  await expect(img).toBeVisible();
  expect(await logoBox(img)).toEqual({ w: 64, h: 36, loaded: true, alt: "USAM" });
});
