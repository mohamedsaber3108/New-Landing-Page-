// LM-SEC-05 on the real runtime: pages carry the safe security headers, the
// site cannot be framed, and pages still work (no script is blocked).
import { test, expect } from "@playwright/test";

test("pages send the security headers and still run their scripts", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  for (const path of ["/", "/about", "/contact", "/admin"]) {
    const res = await page.goto(path);
    const h = res.headers();
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(h["permissions-policy"], path).toContain("camera=()");
  }
  await page.goto("/");
  await page.locator("button.guide-trigger").click();
  await expect(page.locator("[role=dialog].guide-dialog")).toBeVisible();
  expect(errors, "no CSP refusals in the console").toEqual([]);
});

test("another site cannot frame the portal", async ({ page, baseURL }) => {
  await page.setContent("<iframe id=f src=" + baseURL + "/></iframe>");
  await page.waitForTimeout(1500);
  const framed = page.frames().find((f) => f !== page.mainFrame());
  const shown = framed ? await framed.locator(".site-header").count().catch(() => 0) : 0;
  expect(shown, "the portal must not render inside a frame").toBe(0);
});
