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
    // CSP_MODE unset on the test server: report-only (enforce reads the other header).
    const csp = h["content-security-policy"] ?? h["content-security-policy-report-only"] ?? "";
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
  const pick = (h) => h["content-security-policy"] ?? h["content-security-policy-report-only"];
  const a = pick((await request.get("/")).headers());
  const b = pick((await request.get("/")).headers());
  expect(a).toBeTruthy();
  expect(a).not.toBe(b);
});

test("reload and Back keep a matching nonce: pages send no ETag/Last-Modified, so no 304 pairs a new nonce with an old body", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => {
    if (!/Content Security Policy|Refused to/i.test(m.text())) return;
    // Wrangler's Node dev server emits this report-only warning while restoring
    // the RSC back-forward cache. It does not mean an enforced production policy failed.
    if (/\[Report Only\].*unsafe-eval/.test(m.text())) return;
    errors.push(m.text());
  });
  const nonceOf = (h) => /'nonce-([^']+)'/.exec(h["content-security-policy"] ?? h["content-security-policy-report-only"] ?? "")?.[1];
  const first = await page.goto("/about");
  expect(first.headers()["etag"], "no ETag on pages").toBeUndefined();
  expect(first.headers()["last-modified"], "no Last-Modified on pages").toBeUndefined();
  const again = await page.reload();
  expect(again.status(), "a reload is a full 200, never a 304").toBe(200);
  const n = nonceOf(again.headers());
  const scripts = await page.locator("script").evaluateAll((els) => els.map((e) => e.nonce));
  expect(scripts.filter((x) => x !== n)).toEqual([]);
  await page.goto("/contact");
  await page.goBack();
  await expect(page).toHaveURL(/\/about$/);
  await page.locator("button.guide-trigger").click();
  await expect(page.locator("[role=dialog].guide-dialog")).toBeVisible();
  expect(errors).toEqual([]);
});
