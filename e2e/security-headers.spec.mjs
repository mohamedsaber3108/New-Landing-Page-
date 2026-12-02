// LM-SEC-05 on the real runtime: pages carry the safe security headers, the
// site cannot be framed, and pages still work (no script is blocked).
import { test, expect } from "@playwright/test";

test("pages send the security headers and still run their scripts", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => { if (/Content Security Policy|Refused to/i.test(String(e))) errors.push(String(e)); });
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  for (const path of ["/", "/about", "/contact", "/explore", "/status", "/privacy-requests", "/legal", "/admin"]) {
    const res = await page.goto(path);
    const h = res.headers();
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    const csp = h["content-security-policy"] ?? "";
    expect(csp, path).toContain("frame-ancestors 'none'");
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonce, path + ": script-src has a nonce").toBeTruthy();
    // Every script on the page carries this response's nonce.
    const scripts = await page.locator("script").evaluateAll((els) => els.map((e) => e.nonce));
    expect(scripts.length, path).toBeGreaterThan(0);
    expect(scripts.filter((n) => n !== nonce), path + ": scripts without the nonce").toEqual([]);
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

test("the nonce changes on every load", async ({ request }) => {
  const a = (await request.get("/")).headers()["content-security-policy"];
  const b = (await request.get("/")).headers()["content-security-policy"];
  expect(a).not.toBe(b);
});
