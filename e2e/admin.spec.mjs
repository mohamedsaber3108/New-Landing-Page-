// Admin shell in a real browser (L-A1c / L-A3a). Needs the test staff account
// from scripts/e2e-seed-staff.mjs and USAM_MFA_ENCRYPTION_KEY in the server's
// .dev.vars (both made per run by the CI e2e job). Flow: sign in, enrol MFA
// with a TOTP computed here, see the backup codes once, reach the home screen,
// sign out. Every screen is scanned with axe (0 critical), in English; the
// sign-in screen also in Arabic RTL at 360 px.
import { createHmac } from "node:crypto";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const EMAIL = process.env.E2E_STAFF_EMAIL ?? "e2e.admin@example.test";
const PASS = process.env.E2E_STAFF_PASSPHRASE;

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.78.0.${ipSeq}` });
});

function base32Decode(text) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of text.replace(/[\s=]/g, "").toUpperCase()) {
    value = (value << 5) | alphabet.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** RFC 6238 TOTP, SHA-1, 6 digits, 30 s (same as lib/api/staff-mfa.ts). */
function totp(secret, now = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const mac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  const bin = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(bin % 1_000_000).padStart(6, "0");
}

async function noCritical(page, label) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const critical = violations.filter((v) => v.impact === "critical");
  expect(critical.map((v) => `${v.id}: ${v.help}`), `axe critical on ${label}`).toEqual([]);
}

test("admin: not indexed, private, sign-in screen in Arabic RTL at 360 px", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  await context.addCookies([{ name: "usam-locale", value: "ar", url: baseURL }]);
  const page = await context.newPage();
  const res = await page.goto("/admin");
  expect(res.headers()["x-robots-tag"]).toMatch(/noindex/);
  expect(res.headers()["cache-control"]).toMatch(/no-store/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: "دخول الفريق" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await noCritical(page, "sign-in ar 360");
  await context.close();
});

test("admin: sign in, enrol MFA, backup codes once, home, sign out (keyboard)", async ({ page }) => {
  test.skip(!PASS, "E2E_STAFF_PASSPHRASE is set by the CI job");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  await noCritical(page, "sign-in");

  // Wrong passphrase: text error linked to the field, status announced.
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Passphrase").fill("not the passphrase at all");
  await page.keyboard.press("Enter");
  const pass = page.getByLabel("Passphrase");
  await expect(pass).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#passphrase-error")).toHaveText("Email or passphrase is not correct.");
  await expect(pass).toHaveAttribute("aria-describedby", /passphrase-error/);
  await expect(page.locator('[role="status"][aria-live="polite"]')).toHaveText("Email or passphrase is not correct.");

  await pass.fill(PASS);
  await page.keyboard.press("Enter");

  // Enrol-only session (admin without MFA).
  await expect(page.getByRole("heading", { level: 1, name: "Set up two-step sign-in" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Start set-up" })).toBeFocused();
  await page.keyboard.press("Enter");
  const secret = (await page.locator(".admin-secret").innerText()).replace(/\s/g, "");
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  await expect(page.locator(".admin-uri")).toContainText("otpauth://totp/");
  await expect(page.getByText(/A QR code is not shown/)).toBeVisible();
  await noCritical(page, "enrol");

  await page.getByLabel("6-digit code from the app").fill(totp(secret));
  await page.keyboard.press("Enter");

  // Backup codes, shown once; Continue only after "I saved".
  await expect(page.getByRole("heading", { level: 1, name: "Your backup codes" })).toBeVisible();
  await expect(page.locator(".admin-code-list li")).toHaveCount(10);
  const cont = page.getByRole("button", { name: "Continue" });
  await expect(cont).toBeDisabled();
  await noCritical(page, "backup codes");
  await page.getByLabel("I saved my backup codes").focus();
  await page.keyboard.press("Space");
  await expect(cont).toBeEnabled();
  await cont.focus();
  await page.keyboard.press("Enter");

  // Home: role and what it can do.
  await expect(page.getByRole("heading", { level: 1, name: "Staff area" })).toBeVisible();
  await expect(page.locator(".admin-who")).toContainText("Admin");
  await expect(page.locator(".admin-perms li")).toContainText(["See leads", "Edit policy drafts"]);
  await expect(page.locator(".admin-perms")).not.toContainText("Publish policies");
  await noCritical(page, "home");

  // Targets: every button and input is at least 24 px high.
  const small = await page.evaluate(() => [...document.querySelectorAll("button,input")].filter((el) => el.getBoundingClientRect().height < 24).length);
  expect(small).toBe(0);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  // The session is really gone.
  const me = await page.request.get("/api/v1/admin/auth/me");
  expect(me.status()).toBe(401);
});
