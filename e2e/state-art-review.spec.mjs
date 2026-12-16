// Row 83 lows (PR #81 review): empty-state art alignment at 360px in EN and AR, and a dedicated
// success-state check for the contact and enquiry forms. Helpers follow e2e/state-anim.spec.mjs
// and e2e/workflows.spec.mjs. See e2e/playwright.config.mjs.
import { test, expect } from "@playwright/test";

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.83.${Math.floor(ipSeq / 250)}.${(ipSeq % 250) + 1}` });
});

test.describe("empty-state art at 360px", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const locale of ["en", "ar"]) {
    test(`art box is visible, inside the viewport and aligned with the status text (${locale})`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
      await page.goto("/explore");
      await page.waitForFunction(() => {
        const el = document.querySelector(".explore-search input");
        return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
      });
      await page.locator(".explore-search input").fill("zzqxwvkjh");
      const art = page.locator(".explore-search .state-art");
      await expect(art.locator("svg")).toBeVisible();
      const status = page.locator(".explore-search .explore-status[role=status]");
      await expect(status).toBeVisible();

      const m = await page.evaluate(() => {
        const box = (el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
        };
        const artEl = document.querySelector(".explore-search .state-art");
        return {
          dir: getComputedStyle(document.documentElement).direction,
          art: box(artEl),
          svg: box(artEl.querySelector("svg")),
          status: box(document.querySelector(".explore-search .explore-status")),
          vw: document.documentElement.clientWidth,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      expect(m.dir).toBe(locale === "ar" ? "rtl" : "ltr");
      expect(m.art.width).toBeGreaterThan(0);
      expect(m.art.height).toBeGreaterThan(0);
      // Fully inside the viewport, and no horizontal overflow at 360px.
      expect(m.art.left).toBeGreaterThanOrEqual(0);
      expect(m.art.right).toBeLessThanOrEqual(m.vw);
      expect(m.scrollW).toBeLessThanOrEqual(m.vw);
      // The drawing fills its box and sits above the status text.
      expect(Math.abs(m.svg.width - m.art.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(m.svg.height - m.art.height)).toBeLessThanOrEqual(1);
      expect(m.art.bottom).toBeLessThanOrEqual(m.status.top + 1);
      // Same start edge as the text: left in EN, right in AR.
      if (locale === "ar") expect(Math.abs(m.art.right - m.status.right)).toBeLessThanOrEqual(2);
      else expect(Math.abs(m.art.left - m.status.left)).toBeLessThanOrEqual(2);
    });
  }
});

/** Submit and wait for the polite live-region success state (as e2e/workflows.spec.mjs). */
async function expectSuccessArt(page, form) {
  await form.locator('button[type="submit"]').click();
  const status = page.locator('section[role="status"][aria-live="polite"]');
  await expect(status).toBeVisible();
  await expect(status.locator(".lead-reference")).toHaveText(/^USAM-[A-Z0-9]{6}$/);
  const art = status.locator(".state-art");
  await expect(art).toHaveAttribute("aria-hidden", "true");
  await expect(art.locator("svg")).toBeVisible();
  const box = await art.boundingBox();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
  // Decorative: it adds no text to the live region's accessible text.
  expect(await art.innerText()).toBe("");
}

test.describe("success state art", () => {
  test("contact form success shows the hidden success mark above the reference", async ({ page }) => {
    await page.goto("/contact");
    const form = page.locator("section.lead-form form").first();
    await form.locator('[name="name"]').fill("E2E Success Contact");
    await form.locator('[name="email"]').fill(`state-art.${Date.now()}@example.test`);
    await form.locator('[name="message"]').fill("A contact message that is long enough to send.");
    await expectSuccessArt(page, form);
  });

  for (const variant of ["enterprise", "government"]) {
    test(`${variant} enquiry success shows the hidden success mark`, async ({ page }) => {
      await page.goto(variant === "enterprise" ? "/for-enterprises" : "/government");
      const form = page.locator("#enquiry-form form");
      await form.locator('[name="name"]').fill(`E2E ${variant} Success`);
      await form.locator('[name="email"]').fill(`state-art.${variant}.${Date.now()}@example.test`);
      await form.locator('[name="organization"]').fill(`E2E ${variant} Org`);
      await form.locator('[name="role"]').fill("Head of Learning");
      await form.locator('[name="phone"]').fill("+20 100 000 0000");
      await form.locator('[name="country"]').fill("Egypt");
      const firstType = await form.locator('[name="enquiryType"] option:not([disabled])').first().getAttribute("value");
      await form.locator('[name="enquiryType"]').selectOption(firstType);
      if (variant === "government") await form.locator('[name="beneficiaries"]').fill("Public sector staff");
      await form.locator('[name="message"]').fill(`State art ${variant} enquiry message.`);
      await expectSuccessArt(page, form);
    });
  }
});
