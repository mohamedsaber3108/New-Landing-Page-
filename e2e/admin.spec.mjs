// Admin shell in a real browser (L-A1c / L-A3a, review-023). Needs the test
// staff account from scripts/e2e-seed-staff.mjs and USAM_MFA_ENCRYPTION_KEY +
// USAM_AUDIT_HMAC_KEY in the server's .dev.vars (made per run by the CI e2e
// job). The tests run in order on one account:
//   1. sign in, enrol MFA with a TOTP computed here, backup codes once (the
//      language switch keeps them), home, sign out;
//   2. sign in with a backup code, the step-up dialog (focus trap, Esc, focus
//      return, then a real step-up), the idle warning (browser clock), sign out.
// axe runs on every screen and dialog: no critical or serious violation.
import { createHmac } from "node:crypto";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const EMAIL = process.env.E2E_STAFF_EMAIL ?? "e2e.admin@example.test";
const PASS = process.env.E2E_STAFF_PASSPHRASE;
const shared = { secret: "", codes: [] };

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

/** Wait until short CSS animations and transitions (fades, colour changes after hydration) are done,
 *  so axe never reads a colour half-way through a change. Long decorative loops (over 2 s) are ignored. */
async function settled(page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => {
    const d = Number(a.effect?.getTiming?.().duration) || 0;
    return a.playState !== "running" || d > 2000;
  }), null, { timeout: 5000 }).catch(() => {});
}

/** review-023 #3: critical AND serious fail (contrast is "serious"). */
async function noSerious(page, label) {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const bad = violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  expect(bad.map((v) => `${v.id} (${v.impact}): ${v.help}`), `axe critical/serious on ${label}`).toEqual([]);
}

// PR 68 lows 3-4: auth/me answered in the browser only (no account, server or
// route change); every other admin call gets 503, so tabs show fixed error text.
const ALL_PERMS = ["leads:view", "leads:assign", "leads:update-status", "privacy_requests:view", "privacy_requests:assign", "privacy_requests:answer", "privacy_requests:close", "consent:view", "outbox:view", "outbox:retry", "policies:view", "policies:edit-draft", "policies:publish", "audit:view", "overview:view", "health:view", "staff:view", "staff:manage", "leads:export"];
async function asRole(page, role, permissions) {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), (route) => {
    const me = new URL(route.request().url()).pathname === "/api/v1/admin/auth/me";
    const body = me
      ? { data: { user: { email: `e2e.${role}@example.test`, displayName: "E2E", role, permissions }, mfa: { enabled: true, required: true, setupRequired: false } } }
      : { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } };
    return route.fulfill({ status: me ? 200 : 503, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  return page.getByRole("navigation", { name: "Admin menu" });
}

async function focusedInside(locator) {
  return locator.evaluate((el) => el.contains(document.activeElement));
}

async function signIn(page) {
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Passphrase").fill(PASS);
  await page.keyboard.press("Enter");
}

test.describe.configure({ mode: "serial" });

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
  await noSerious(page, "sign-in ar 360");
  await context.close();
});

test("admin: sign in, enrol MFA, backup codes once (language switch keeps them), home, sign out", async ({ page }) => {
  test.skip(!PASS, "E2E_STAFF_PASSPHRASE is set by the CI job");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  // The live region is in the tree even when empty (review-023 #2).
  // Scoped to <main>: the two always-mounted toast regions sit outside it.
  await expect(page.locator('main [role="status"][aria-live="polite"]')).toHaveCount(1);
  await expect(page.locator('.admin-toasts [role="status"][aria-live="polite"]')).toHaveCount(1);
  await expect(page.locator(".admin-toasts [role=alert]")).toHaveCount(1);
  await expect(page.locator(".admin-toasts .admin-toast")).toHaveCount(0);
  await noSerious(page, "sign-in");

  // Wrong passphrase: text error linked to the field; it clears while typing.
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Passphrase").fill("not the passphrase at all");
  await page.keyboard.press("Enter");
  const pass = page.getByLabel("Passphrase");
  await expect(pass).toHaveAttribute("aria-invalid", "true");
  await expect(pass).toBeFocused();
  await expect(page.locator("#passphrase-error")).toHaveText("Email or passphrase is not correct.");
  await expect(pass).toHaveAttribute("aria-describedby", /passphrase-error/);
  await pass.fill(PASS);
  await expect(pass).not.toHaveAttribute("aria-invalid", "true");
  await page.keyboard.press("Enter");

  // Enrol-only session (admin without MFA).
  await expect(page.getByRole("heading", { level: 1, name: "Set up two-step sign-in" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Start set-up" })).toBeFocused();
  await page.keyboard.press("Enter");
  const secret = (await page.locator(".admin-secret").innerText()).replace(/\s/g, "");
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  shared.secret = secret;
  await expect(page.locator(".admin-uri")).toContainText("otpauth://totp/");
  await expect(page.getByText(/A QR code is not shown/)).toBeVisible();
  const codeField = page.getByLabel("6-digit code from the app");
  await expect(codeField).toBeFocused();
  await expect(codeField).toHaveAttribute("inputmode", "numeric");
  await noSerious(page, "enrol");
  await page.keyboard.type(totp(secret));
  await page.keyboard.press("Enter");

  // Backup codes, shown once; Continue only after "I saved".
  await expect(page.getByRole("heading", { level: 1, name: "Your backup codes" })).toBeVisible();
  const list = page.locator(".admin-code-list li");
  await expect(list).toHaveCount(10);
  shared.codes = await list.allInnerTexts();
  // review-023 #1: switching language must not lose the one-time codes.
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: "رموزك الاحتياطية" })).toBeVisible();
  await expect(list).toHaveText(shared.codes);
  await noSerious(page, "backup codes ar");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  const cont = page.getByRole("button", { name: "Continue" });
  await expect(cont).toBeDisabled();
  await noSerious(page, "backup codes");
  await page.getByLabel("I saved my backup codes").focus();
  await page.keyboard.press("Space");
  await expect(cont).toBeEnabled();
  await cont.focus();
  await page.keyboard.press("Enter");

  // Home: role and what it can do.
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await expect(page.locator(".admin-topbar-role")).toContainText("Admin");
  // The raw permission list is gone from the screens; the Roles screen explains each role instead.
  await expect(page.locator(".admin-perms")).toHaveCount(0);
  // LND-ADM-07 Overview: the six cards of an Admin (four counts, plus helpful yes and no), each a real number or the last-audit time, never a blank.
  const cards = page.locator(".admin-overview .admin-card");
  await expect(cards).toHaveCount(6);
  await expect(page.locator(".admin-card[data-card=new_leads] .admin-card-value")).toHaveText(/^\d+$/);
  await expect(page.locator(".admin-card[data-card=last_audit] .admin-card-value time")).toHaveAttribute("title", /Cairo time/);
  await expect(page.locator(".admin-overview .is-error")).toHaveCount(0);
  await noSerious(page, "home");

  // LND-ADM-03 Leads screen: a real enquiry sent through the public API shows up.
  const sent = await page.request.post("/api/v1/leads", {
    headers: { "Content-Type": "application/json", "Idempotency-Key": `e2e-lead-${Date.now()}` },
    data: { name: "E2E Lead Person", email: "e2e.lead@example.test", kind: "enterprise", locale: "en", message: "An enquiry for the admin leads e2e test." },
  });
  expect(sent.status(), await sent.text()).toBeLessThan(300);
  const reference = (await sent.json()).data.reference;
  await page.getByRole("link", { name: "Leads", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Leads" })).toBeVisible();
  // exact: each lead card also has a "Change status" menu (strict-mode clash in CI).
  await page.getByLabel("Status", { exact: true }).selectOption("received");
  await page.getByLabel("Type", { exact: true }).selectOption("enterprise");
  // PR 35 low: a changed filter that is not applied yet says so; applying it removes the note.
  const pendingNote = page.locator(".admin-leads").getByText("You changed a filter. Press Show to apply it.");
  await expect(pendingNote).toBeVisible();
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(pendingNote).toHaveCount(0);
  const card = page.locator(".admin-lead", { hasText: reference });
  await expect(card).toBeVisible();
  await expect(card).toContainText("e2e.lead@example.test");
  await card.getByRole("button", { name: "Show message" }).click();
  await expect(card.locator(".admin-lead-message")).toHaveText("An enquiry for the admin leads e2e test.");
  expect(page.url()).not.toContain("e2e.lead");
  await noSerious(page, "leads");

  // Status change (audited write): received -> triaged, shown on the card and in the audit log.
  await card.getByLabel("Change status").selectOption("triaged");
  await card.getByRole("button", { name: "Save status" }).click();
  // Two forms per card since ADM-06 (status, assignee): read the status form's own line.
  await expect(card.locator("form.admin-lead-status", { has: page.getByLabel("Change status") }).locator(".admin-lead-note")).toContainText("status is now Triaged");
  await expect(card.locator(".admin-badge")).toHaveText("Triaged");
  // PR 34 L6: Save on the same status says so, and sends nothing.
  let samePatch = 0;
  const countPatch = (r) => { if (r.method() === "PATCH" && new URL(r.url()).pathname === "/api/v1/admin/leads") samePatch++; };
  page.on("request", countPatch);
  await card.getByRole("button", { name: "Save status" }).click();
  await expect(card.locator("form.admin-lead-status", { has: page.getByLabel("Change status") }).locator(".admin-lead-note")).toHaveText("This is already the status. Nothing to save.");
  page.off("request", countPatch);
  expect(samePatch).toBe(0);
  // Read the log the way the admin page does (same-origin fetch with the session
  // cookie); the separate request context got a 401 in CI.
  const audit = await page.evaluate(async () => {
    const r = await fetch("/api/v1/admin/audit?action=leads:update-status", { credentials: "same-origin", cache: "no-store" });
    return { status: r.status, body: await r.json().catch(() => null) };
  });
  expect(audit.status).toBe(200);
  const rows = audit.body.data.entries;
  expect(rows.some((r) => r.targetId === reference && r.result === "success" && r.afterJson.includes("triaged"))).toBe(true);
  await noSerious(page, "lead status");

  // PR 67 lows 2-3, PR 66 low 4: a failed "older leads" keeps rows as stale; a
  // keyboard Retry keeps focus in the zone and asks for the SAME next page.
  const fakeLead = { id: 990001, reference: "LD-E2E-FAKE", createdAt: "2026-12-01 10:00:00", kind: "general", status: "received", name: "Fake Row", email: "fake.row@example.test", organization: null, message: "Fake." };
  const answers = [
    { status: 200, body: { data: { leads: [fakeLead] }, meta: { nextCursor: "990001" } } },
    { status: 500, body: { error: { code: "internal", message: "e2e", retryable: true, requestId: "e2e" } } },
    { status: 200, body: { data: { leads: [] }, meta: {} } },
  ];
  const asked = [];
  const leadsApi = (url) => url.pathname === "/api/v1/admin/leads";
  await page.route(leadsApi, (route) => {
    const a = route.request().method() === "GET" ? answers.shift() : undefined;
    if (!a) return route.continue();
    asked.push(new URL(route.request().url()).searchParams.get("beforeId"));
    return route.fulfill({ status: a.status, contentType: "application/json", body: JSON.stringify(a.body) });
  });
  const leadsTab = page.locator(".admin-leads");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  const fakeCard = page.locator(".admin-lead", { hasText: "LD-E2E-FAKE" });
  await expect(fakeCard).toBeVisible();
  await page.getByRole("button", { name: "Show older leads" }).click();
  const stale = leadsTab.locator('[data-state="stale"]');
  await expect(stale).toContainText("may be out of date");
  await expect(stale.locator("time")).toBeVisible();
  await expect(fakeCard).toBeVisible();
  await expect(leadsTab.locator('[role="alert"]')).toHaveCount(0);
  await noSerious(page, "leads stale");
  await stale.getByRole("button", { name: "Try again" }).focus();
  await page.keyboard.press("Enter");
  await expect(leadsTab.locator(".admin-state-zone")).toBeFocused();
  await expect.poll(() => asked).toEqual([null, "990001", "990001"]);
  await expect(stale).toHaveCount(0);
  await expect(fakeCard).toBeVisible();
  await expect(page.getByRole("button", { name: "Show older leads" })).toHaveCount(0);
  await page.unroute(leadsApi);

  // O19-L13 audit log viewer: the status change shows as one row with its change.
  await page.getByRole("link", { name: "Activity log", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Activity log" })).toBeVisible();
  const auditRow = page.locator(".admin-audit-row[data-action=\"leads:update-status\"]", { hasText: reference });
  await expect(auditRow).toBeVisible();
  await expect(auditRow).toContainText("status: received -> triaged");
  await expect(auditRow.locator(".admin-badge")).toHaveText("Done");
  await page.getByLabel("Result", { exact: true }).selectOption("denied");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.locator(".admin-audit-row.result-success")).toHaveCount(0);
  await noSerious(page, "audit log");

  // O19-L10 Privacy requests screen: a real request sent through the public API shows up, read only.
  const prq = await page.request.post("/api/v1/privacy-requests", {
    headers: { "Content-Type": "application/json", "Idempotency-Key": `e2e-prq-${Date.now()}` },
    data: { requestType: "access", name: "E2E Privacy Person", email: "e2e.privacy@example.test", locale: "en", message: "Please show me my data (e2e)." },
  });
  expect(prq.status(), await prq.text()).toBeLessThan(300);
  const prqRef = (await prq.json()).data.reference;
  await page.getByRole("link", { name: "Privacy requests", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy requests" })).toBeVisible();
  await page.getByLabel("Status", { exact: true }).selectOption("received");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  const prqCard = page.locator(".admin-privacy .admin-lead", { hasText: prqRef });
  await expect(prqCard).toBeVisible();
  await expect(prqCard).toContainText("e2e.privacy@example.test");
  await expect(prqCard).toContainText("See my data");
  await expect(prqCard).toContainText("Identity not checked yet");
  await prqCard.getByRole("button", { name: "Show message" }).click();
  await expect(prqCard.locator(".admin-lead-message")).toHaveText("Please show me my data (e2e).");
  // R13a: an admin can now work on a request: one filter menu plus the card's own form.
  await expect(page.locator(".admin-privacy .admin-filters select")).toHaveCount(1);
  await expect(prqCard.getByLabel("Move to")).toBeVisible();
  await expect(prqCard.getByLabel("Identity checked")).not.toBeChecked();
  const smallPrivacy = await page.evaluate(() => [...document.querySelectorAll(".admin-privacy button,.admin-privacy input,.admin-privacy select")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height < 24; }).length);
  expect(smallPrivacy).toBe(0);
  expect(page.url()).not.toContain("e2e.privacy");
  await noSerious(page, "privacy requests");

  // Consent records: counts only, no names (the lead above recorded consent events).
  await page.getByRole("link", { name: "Consent records", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Consent records" })).toBeVisible();
  await expect(page.locator(".admin-consent table").first()).toBeVisible();
  await expect(page.locator(".admin-consent")).toContainText("Product news by email");
  await expect(page.locator(".admin-consent")).not.toContainText("E2E Lead Person");
  await noSerious(page, "consent records");

  // O19-L12 Notification outbox: the lead and privacy request above queued events; they show, read only.
  await page.getByRole("link", { name: "Email queue", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Email queue" })).toBeVisible();
  await expect(page.locator(".admin-outbox li[data-status]").first()).toBeVisible();
  await expect(page.locator(".admin-outbox")).toContainText("New lead");
  await expect(page.locator(".admin-outbox")).toContainText(reference);
  await expect(page.locator(".admin-outbox")).not.toContainText("e2e.lead@example.test");
  await noSerious(page, "notification outbox");
  const small = await page.evaluate(() => [...document.querySelectorAll("button,input")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height < 24; }).length);
  expect(small).toBe(0);

  await page.locator(".admin-topbar").getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  expect((await page.request.get("/api/v1/admin/auth/me")).status()).toBe(401);
});

test("admin: backup-code sign-in, step-up dialog and idle warning (focus trap, Esc, focus return)", async ({ page }) => {
  test.skip(!PASS || !shared.secret, "needs the enrolled account from the test before");
  await page.clock.install();
  await page.goto("/admin");
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1, name: "Enter your code" })).toBeFocused();
  await expect(page.getByLabel("Code or backup code")).toHaveAttribute("inputmode", "text");
  await noSerious(page, "mfa");
  await page.getByLabel("Code or backup code").fill(shared.codes[0].toLowerCase()); // pasted, any case
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();

  // Step-up: the first answer is a "needs a fresh code" 403 (as after 5 min).
  await page.route("**/api/v1/admin/auth/mfa/backup-codes", (route) =>
    route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: "forbidden", message: "step-up", retryable: false, requestId: "e2e" } }) }),
    { times: 1 },
  );
  await page.getByRole("link", { name: "My account", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My account" })).toBeVisible();
  const opener = page.getByRole("button", { name: "Make new backup codes" });
  await opener.focus();
  await page.keyboard.press("Enter");
  const stepUp = page.locator('[role="dialog"][aria-modal="true"]');
  await expect(stepUp).toBeVisible();
  await expect(stepUp).toHaveAttribute("aria-labelledby", "step-up-heading");
  await expect(stepUp).toHaveAttribute("aria-describedby", "step-up-intro");
  await expect(page.getByLabel("Code or backup code")).toBeFocused();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  expect(await focusedInside(stepUp)).toBe(true);
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+Tab");
  expect(await focusedInside(stepUp)).toBe(true);
  await expect(page.locator(".admin-main")).toHaveAttribute("inert", "");
  await noSerious(page, "step-up dialog");
  await page.keyboard.press("Escape");
  await expect(stepUp).toHaveCount(0);
  await expect(opener).toBeFocused();

  // Again, with a real step-up code: the dialog closes and the new codes come.
  await page.route("**/api/v1/admin/auth/mfa/backup-codes", (route) =>
    route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: "forbidden", message: "step-up", retryable: false, requestId: "e2e" } }) }),
    { times: 1 },
  );
  await page.keyboard.press("Enter");
  await expect(stepUp).toBeVisible();
  await page.keyboard.type("000000");
  await page.keyboard.press("Enter");
  await expect(page.locator("#step-up-code-error")).toHaveText("The code is not correct.");
  await page.keyboard.type(totp(shared.secret, Date.now() + 30_000));
  await page.keyboard.press("Enter");
  await expect(stepUp).toHaveCount(0);
  await expect(page.locator("#new-codes-heading")).toBeFocused(); // review-023 #8
  await expect(page.locator(".admin-code-list li")).toHaveCount(10);
  shared.codes = await page.locator(".admin-code-list li").allInnerTexts(); // the old ones no longer work
  await page.getByLabel("I saved my backup codes").check();
  await page.getByRole("button", { name: "Continue" }).click();

  // Idle warning 2 minutes before the 30-minute end (browser clock).
  const signOut = page.locator(".admin-topbar").getByRole("button", { name: "Sign out" });
  await signOut.focus();
  await page.clock.fastForward("28:10");
  const idle = page.locator('[role="alertdialog"][aria-modal="true"]');
  await expect(idle).toBeVisible();
  await expect(idle).toHaveAttribute("aria-describedby", "timeout-body");
  await expect(page.locator("#timeout-body")).toContainText("signed out in about 2 minutes");
  await expect(page.getByRole("button", { name: "Stay signed in" })).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
  expect(await focusedInside(idle)).toBe(true);
  await noSerious(page, "idle dialog");
  await page.keyboard.press("Escape"); // Esc = stay signed in
  await expect(idle).toHaveCount(0);
  await expect(signOut).toBeFocused();
  await expect(page.getByRole("heading", { level: 1, name: "My account" })).toBeVisible(); // screen kept (review-023 #6)

  // Once more, with the button.
  await page.clock.fastForward("28:10");
  await expect(idle).toBeVisible();
  await page.getByRole("button", { name: "Stay signed in" }).click();
  await expect(idle).toHaveCount(0);

  await signOut.click();
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
});

test("admin: Back and a back-forward-cache restore never bring back backup codes (review-024 #1)", async ({ page }) => {
  test.skip(!PASS || !shared.codes.length, "needs the enrolled account and codes from the tests before");
  await page.goto("/admin");
  await signIn(page);
  await page.getByLabel("Code or backup code").fill(shared.codes[1]);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await page.getByRole("link", { name: "My account", exact: true }).click();
  const list = page.locator(".admin-code-list li");
  const makeCodes = page.getByRole("button", { name: "Make new backup codes" });

  // 1. Real Back: codes on screen, go to another page, press Back.
  await makeCodes.click(); // fresh sign-in, so no step-up needed
  await expect(list).toHaveCount(10);
  const firstCodes = await list.allInnerTexts();
  await page.goto("/about");
  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/my-account$/);
  await expect(page.getByRole("heading", { level: 1, name: "My account" })).toBeVisible();
  await expect(list).toHaveCount(0);
  for (const code of firstCodes) await expect(page.getByText(code, { exact: true })).toHaveCount(0);

  // 2. Restore from the back-forward cache. Headless Chromium never restores
  // a page from it here (BackForwardCacheDisabledForDelegate), so send the
  // same event a browser sends then: pageshow with persisted = true.
  await makeCodes.click();
  await expect(list).toHaveCount(10);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(list).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "My account" })).toBeVisible(); // re-checked with auth/me
  await expect(makeCodes).toBeVisible();

  await page.locator(".admin-topbar").getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
});

test("admin: nav groups per role, axe in dark colour scheme (auth/me faked in the browser)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  await noSerious(page, "sign-in dark");

  const nav = await asRole(page, "super_admin", ALL_PERMS);
  await expect(nav.getByRole("group")).toHaveCount(7);
  for (const name of ["Home", "Inbox", "Website", "Legal", "Team", "System", "Me"]) await expect(nav.getByRole("group", { name, exact: true })).toBeVisible();
  await expect(nav.getByRole("group", { name: "Team" }).getByRole("link", { name: "Staff", exact: true })).toBeVisible();
  await noSerious(page, "home super admin dark");

  const agent = await asRole(page, "lead_inbox_agent", ["leads:view", "leads:assign", "leads:update-status", "overview:view"]);
  await expect(agent.getByRole("group")).toHaveCount(3);
  await expect(agent.getByRole("group", { name: "Inbox", exact: true })).toBeVisible();
  await expect(agent.getByRole("link")).toHaveText(["Overview", "Leads", "My account"]);
  await noSerious(page, "home lead inbox agent dark");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// LM-ADM-14: command palette and tour (auth/me faked in the browser).
test("admin: Ctrl+K palette lists only allowed sections; the tour shows once", async ({ page }) => {
  const nav = await asRole(page, "super_admin", ALL_PERMS);
  await expect(page.locator(".admin-tour")).toBeVisible();
  await page.keyboard.press("Control+K");
  const dialog = page.getByRole("dialog", { name: "Search sections" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await noSerious(page, "palette");
  await page.keyboard.type("activ");
  await expect(dialog.getByRole("option")).toHaveCount(1);
  await expect(dialog.getByRole("status")).toHaveText("1 section matches.");
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Activity log", exact: true })).toHaveAttribute("aria-current", "page");

  // Escape closes; focus goes back to the button that opened it.
  const opener = page.getByRole("button", { name: "Search sections" });
  await opener.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  // A Lead Inbox Agent never sees Audit.
  await asRole(page, "lead_inbox_agent", ["leads:view", "leads:assign", "leads:update-status", "overview:view"]);
  await page.keyboard.press("Control+K");
  await expect(dialog.getByRole("option")).toHaveCount(3);
  await page.keyboard.type("activity");
  await expect(dialog.getByRole("option")).toHaveCount(0);
  await expect(dialog.getByRole("status")).toHaveText("No sections match.");
  await page.keyboard.press("Escape");

  // Tour: Skip hides it, and it stays hidden after a reload; "Show tour again" brings it back.
  await expect(page.locator(".admin-tour")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator(".admin-tour")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await expect(page.locator(".admin-tour")).toHaveCount(0);
  await page.getByRole("link", { name: "My account", exact: true }).click();
  await page.getByRole("button", { name: "Show tour again" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "The side menu" })).toBeFocused();
  await noSerious(page, "tour");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// ADM-06: lead assignment on the Leads screen (browser only: the admin API is mocked,
// the real routes are covered by test/admin-lead-assign.test.ts).
test("admin: Leads screen shows the assignee and assigns a lead (agent role), no serious axe", async ({ page }) => {
  const lead = { id: 1, reference: "USAM-E2E001", createdAt: "2026-12-15 06:00:00", kind: "general", status: "received", name: "E2E", email: "e2e@example.test", organization: null, message: "m", assignedStaffId: null };
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.agent@example.test", displayName: "E2E", role: "lead_inbox_agent", permissions: ["leads:view", "leads:assign", "leads:update-status", "overview:view"] }, mfa: { enabled: true, required: false, setupRequired: false } } });
    if (p === "/api/v1/admin/leads/assign" && req.method() === "GET") return json(200, { data: { staff: [{ id: 5, displayName: "Badr" }] } });
    if (p === "/api/v1/admin/leads/assign" && req.method() === "PATCH") { sent.push(req.postDataJSON()); return json(200, { data: { reference: lead.reference, assigneeId: 5, changed: true } }); }
    if (p === "/api/v1/admin/leads") return json(200, { data: { count: 1, leads: [lead] }, meta: {} });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Leads", exact: true }).click();
  const item = page.locator(".admin-lead").first();
  await expect(item.locator("dd").last()).toHaveText("Nobody");
  const picker = item.getByLabel("Assigned to");
  await picker.selectOption({ label: "Badr" });
  await item.getByRole("button", { name: "Assign" }).click();
  await expect(item.getByRole("status").last()).toHaveText("USAM-E2E001: assigned to Badr.");
  await expect(item.locator("dd").last()).toHaveText("Badr");
  expect(sent).toEqual([{ reference: "USAM-E2E001", assigneeId: 5 }]);
  await noSerious(page, "leads assign");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// P6.6 / P1.3 / P1.5 / P1.7 / P7.1: search, duplicates, the lead detail address with a breadcrumb,
// a note with a mention, a reply template, the main action and the help panel; keyboard only.
test("admin: lead detail page by keyboard: breadcrumb, note with @mention, reply template, help; no serious axe", async ({ page }) => {
  const a = { id: 11, reference: "USAM-E2E011", createdAt: "2026-12-15 06:00:00", kind: "general", status: "received", name: "Sara", email: "same@example.test", organization: null, message: "First", assignedStaffId: null };
  const b = { ...a, id: 12, reference: "USAM-E2E012", name: "Omar", message: "Second" };
  const notes = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.addInitScript(() => { try { window.localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); } catch {} });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.agent@example.test", displayName: "E2E", role: "lead_inbox_agent", permissions: ["leads:view", "leads:assign", "leads:update-status", "overview:view"] }, mfa: { enabled: true, required: false, setupRequired: false } } });
    if (p === "/api/v1/admin/leads/assign" && req.method() === "GET") return json(200, { data: { staff: [{ id: 5, displayName: "Badr" }] } });
    if (p === "/api/v1/admin/leads/notes" && req.method() === "GET") return json(200, { data: { notes } });
    if (p === "/api/v1/admin/leads/notes" && req.method() === "POST") {
      const body = req.postDataJSON();
      notes.unshift({ id: notes.length + 1, author: "E2E", staffId: 1, body: body.body, createdAt: new Date().toISOString(), mentions: body.body.includes("@Badr") ? [{ id: 5, name: "Badr" }] : [] });
      return json(200, { data: { added: true, mentions: [5] } });
    }
    if (p === "/api/v1/admin/leads") return json(200, { data: { count: u.searchParams.get("id") ? 1 : 2, leads: u.searchParams.get("id") === "12" ? [b] : [a, b] }, meta: {} });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin/leads");
  await expect(page.locator("[data-duplicate]")).toHaveCount(2);
  await noSerious(page, "leads list with search and details links");
  // Main action at the end of the page header moves focus to the search box.
  await page.getByRole("button", { name: "Search leads" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Search the leads shown")).toBeFocused();
  await page.keyboard.type("omar");
  await expect(page.locator(".admin-lead")).toHaveCount(1);
  // Help panel: opens, Esc closes and focus returns to the ? button.
  const help = page.getByRole("button", { name: "Help for this screen" });
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Help: Leads" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Help: Leads" })).toBeHidden();
  await expect(help).toBeFocused();
  // Detail page by keyboard.
  await page.getByRole("link", { name: /Open details.*USAM-E2E012/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/leads\/12$/);
  const crumbs = page.getByRole("navigation", { name: "You are here" });
  await expect(crumbs.getByRole("link", { name: "Leads" })).toBeVisible();
  await expect(crumbs.locator("[aria-current=page]")).toHaveText("USAM-E2E012");
  await page.getByLabel("New note").focus();
  await page.keyboard.type("Called back, @Badr please follow up");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator(".admin-note-body")).toHaveText("Called back, @Badr please follow up");
  await expect(page.locator(".admin-notes")).toContainText("Mentioned: Badr");
  await page.getByLabel("Template").selectOption("call");
  await expect(page.locator(".admin-reply")).toContainText("Hello Omar");
  await expect(page.locator(".admin-reply")).toContainText("USAM-E2E012");
  await noSerious(page, "lead detail");
  // Reload keeps the detail page; Back returns to the list.
  await page.reload();
  await expect(page.locator(".admin-lead-detail")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/leads$/);
  await expect(page.locator(".admin-lead").first()).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R13a: privacy request actions (browser only: the admin API is mocked; the real
// route is covered by test/admin-privacy-actions.test.ts).
test("admin: Privacy screen offers only allowed moves, checks identity, saves; no serious axe", async ({ page }) => {
  const row = { id: 1, reference: "PRQ-E2E001", createdAt: "2026-12-15 06:00:00", requestType: "deletion", status: "in_review", identityVerified: false, name: "E2E", email: "e2e@example.test", relatedReference: null, locale: "en", message: "delete" };
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.admin@example.test", displayName: "E2E", role: "admin", permissions: ["privacy_requests:view", "privacy_requests:answer", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/privacy-requests" && req.method() === "GET") return json(200, { data: { count: 1, requests: [row] }, meta: {} });
    if (p === "/api/v1/admin/privacy-requests" && req.method() === "PATCH") { sent.push(req.postDataJSON()); return json(200, { data: { updated: true, changed: true } }); }
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Privacy requests", exact: true }).click();
  const item = page.locator(".admin-lead").first();
  const move = item.getByLabel("Move to");
  // Unverified deletion: only "Rejected" is offered besides keeping the status.
  await expect(move.locator("option")).toHaveCount(2);
  await item.getByLabel("Identity checked").check();
  await expect(move.locator("option")).toHaveCount(4);
  await move.selectOption("action_in_progress");
  await item.getByLabel(/Set who handles it/).fill("Amal");
  await item.getByRole("button", { name: "Save" }).click();
  await expect(item.getByRole("status").last()).toHaveText("PRQ-E2E001: saved.");
  expect(sent).toEqual([{ reference: "PRQ-E2E001", status: "action_in_progress", identityVerified: true, assignedTo: "Amal" }]);
  await expect(item.locator(".admin-badge")).not.toHaveText("In review");
  await noSerious(page, "privacy actions");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R13b: outbox retry (browser only: the admin API is mocked; the real route is
// covered by test/admin-outbox-retry.test.ts).
test("admin: Outbox shows Try sending again only for events that gave up; no serious axe", async ({ page }) => {
  const base = { eventType: "lead.created", aggregateRef: "USAM-E2E001", attempts: 5, lastError: "Webhook answered 500.", nextAttemptAt: "2026-12-15T06:00:00.000Z", createdAt: "2026-12-15 06:00:00", deliveredAt: null };
  const events = [{ id: 2, status: "dead_letter", ...base }, { id: 1, status: "delivered", ...base, deliveredAt: "2026-12-15 06:01:00" }];
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.admin@example.test", displayName: "E2E", role: "admin", permissions: ["outbox:view", "outbox:retry", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/outbox") return json(200, { data: { count: 2, events, channelConfigured: true, channelState: "webhook" }, meta: {} });
    if (p === "/api/v1/admin/outbox/retry") { sent.push(req.postDataJSON()); return json(200, { data: { id: 2, status: "pending", queued: true } }); }
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Email queue", exact: true }).click();
  const buttons = page.getByRole("button", { name: "Try sending again" });
  await expect(buttons).toHaveCount(1);
  await buttons.click();
  await expect(page.getByRole("status").filter({ hasText: "Back in the queue" })).toBeVisible();
  expect(sent).toEqual([{ id: 2 }]);
  await expect(buttons).toHaveCount(0);
  await noSerious(page, "outbox retry");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R13c: policy text editing (browser only: the admin API is mocked; the real routes
// are covered by test/admin-policy-drafts.test.ts).
test("admin: edit a policy text as a draft, then publish the draft (Super Admin); no serious axe", async ({ page }) => {
  const row = { policyType: "terms", locale: "en", baselineVersion: "2026-11-01", baselineApproval: "draft", publishedVersion: "2026-11-01", publishedEffectiveAt: "2026-11-01", versionCount: 1 };
  const text = { title: "Terms of use", scope: "Scope text", appliesTo: "Everyone", sections: [{ id: "intro", heading: "Intro", body: ["First paragraph.", "Second paragraph."] }] };
  let draft = null;
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.owner@example.test", displayName: "E2E", role: "super_admin", permissions: ["policies:view", "policies:edit-draft", "policies:publish", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/policies/draft" && req.method() === "GET") return json(200, { data: { policyType: "terms", locale: "en", source: draft ? "draft" : "current", text: draft ?? text, updatedBy: null, updatedAt: null } });
    if (p === "/api/v1/admin/policies/draft" && req.method() === "PUT") { const b = req.postDataJSON(); sent.push(["PUT", b]); draft = b.text; return json(200, { data: { saved: true } }); }
    if (p === "/api/v1/admin/policies" && req.method() === "POST") { sent.push(["POST", req.postDataJSON()]); return json(201, { data: { published: true, version: "2026-12-15-r1", fromDraft: true } }); }
    if (p === "/api/v1/admin/policies") return json(200, { data: { policies: [row] } });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Policies", exact: true }).click();
  await page.getByRole("button", { name: /Edit text/ }).first().click();
  await expect(page.getByLabel("Title")).toHaveValue("Terms of use");
  await expect(page.getByLabel("Section 1 text")).toHaveValue("First paragraph.\n\nSecond paragraph.");
  await page.getByLabel("Title").fill("Terms of use (2027)");
  await page.getByLabel(/Reason for this change/).fill("counsel edits round 1");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator(".admin-policy-editor .admin-status")).toHaveText("Draft saved. It is not live.");
  expect(sent[0]).toEqual(["PUT", { policyType: "terms", locale: "en", text: { ...text, title: "Terms of use (2027)" }, reason: "counsel edits round 1" }]);
  await page.getByRole("button", { name: "Publish draft" }).click();
  await page.getByLabel("New version name").fill("2026-12-15-r1");
  await page.getByLabel("Reason", { exact: true }).fill("counsel approved the text");
  await page.locator("[data-reason-confirm] button[type=submit]").click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toEqual(["POST", { policyType: "terms", locale: "en", version: "2026-12-15-r1", reason: "counsel approved the text", fromDraft: true }]);
  await noSerious(page, "policy editor");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R20 round 3 (PR 70 and PR 71 lows), browser only with the admin API mocked.
test("admin: tour with blocked storage shows once per tab; Cancel on a staff confirm returns focus", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
  });
  const staff = [{ id: 2, displayName: "Badr", email: "badr@example.test", role: "admin", mfaEnabled: true, status: "active", lockedUntil: null, createdAt: "2026-12-01", lastSignInAt: null }];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.owner@example.test", displayName: "E2E", role: "super_admin", permissions: ["staff:view", "staff:manage", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/staff") return json(200, { data: { staff } });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await expect(page.locator(".admin-tour")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator(".admin-tour")).toHaveCount(0);
  await page.getByRole("link", { name: "Staff", exact: true }).first().click();
  await page.getByRole("link", { name: "Overview", exact: true }).first().click();
  await expect(page.locator(".admin-tour")).toHaveCount(0);

  await page.getByRole("link", { name: "Staff", exact: true }).first().click();
  const disable = page.getByRole("button", { name: "Disable account" });
  await disable.click();
  await page.locator("[data-reason-confirm]").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Disable account" })).toBeFocused();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R14a: site switches card (browser only: the admin API is mocked; routes are
// covered by test/site-flags.test.ts).
test("admin: Super Admin turns a site switch off with a reason; no serious axe", async ({ page }) => {
  let enabled = true;
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.owner@example.test", displayName: "E2E", role: "super_admin", permissions: ["health:view", "flags:view", "flags:manage", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/flags" && req.method() === "GET") return json(200, { data: { flags: [{ key: "pwa_install", enabled, stored: !enabled, updatedBy: enabled ? null : "staff:1", updatedAt: enabled ? null : "2026-12-15T08:00:00Z" }] } });
    if (p === "/api/v1/admin/flags" && req.method() === "PATCH") { const b = req.postDataJSON(); sent.push(b); enabled = b.enabled; return json(200, { data: { key: b.key, enabled: b.enabled, changed: true } }); }
    if (p === "/api/v1/admin/health") return json(200, { data: { status: "ok", checks: [] } });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Site switches", exact: true }).first().click();
  const card = page.locator(".admin-flags");
  await expect(card.locator("[data-flag=pwa_install] .admin-tag")).toHaveText("On");
  await card.getByRole("button", { name: /Turn off/ }).click();
  await card.getByLabel("Reason", { exact: true }).fill("install prompt issue");
  await card.locator("[data-reason-confirm] button[type=submit]").click();
  await expect(card.locator("[data-flag=pwa_install] .admin-tag")).toHaveText("Off");
  expect(sent).toEqual([{ key: "pwa_install", enabled: false, reason: "install prompt issue" }]);
  await noSerious(page, "site switches");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R14b: product registry card (read-only, health:view). Admin sees it, but not the site switches.
test("admin: product registry lists every product with its check date; Admin has no switches; no serious axe", async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.admin@example.test", displayName: "E2E", role: "admin", permissions: ["health:view", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/health") return json(200, { data: { status: "ok", checks: [] } });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Products", exact: true }).first().click();
  const reg = page.locator(".admin-products");
  await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
  expect(await reg.locator("li[data-product]").count()).toBeGreaterThanOrEqual(4);
  await expect(reg.locator("li[data-product=education]")).toContainText("https://edu.usamif.com");
  await expect(page.locator(".admin-flags")).toHaveCount(0);
  await noSerious(page, "product registry");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R14c: FAQ text editor (browser only, admin API mocked; routes in test/faq-content.test.ts).
test("admin: Admin edits the FAQ as a draft; no publish button for Admin; no serious axe", async ({ page }) => {
  const builtIn = [{ title: "Where should I start?", body: "Choose Explore." }, { title: "Second?", body: "Answer two." }];
  let draft = null;
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.admin@example.test", displayName: "E2E", role: "admin", permissions: ["policies:view", "pages:view", "pages:edit-draft", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/content/faq" && req.method() === "GET") return json(200, { data: { locale: "en", builtIn, published: null, draft: draft ? { items: draft, updatedBy: "staff:2", updatedAt: "2026-12-15" } : null } });
    if (p === "/api/v1/admin/content/faq" && req.method() === "PUT") { const b = req.postDataJSON(); sent.push(b); draft = b.items; return json(200, { data: { saved: true } }); }
    if (p === "/api/v1/admin/policies") return json(200, { data: { policies: [] } });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Pages and text", exact: true }).first().click();
  await page.getByRole("button", { name: "Questions and answers" }).click();
  const ed = page.locator(".admin-faq-editor");
  await expect(ed.getByLabel("Question 1")).toHaveValue("Where should I start?");
  await ed.getByLabel("Answer 1").fill("Start with Explore, or ask the guide.");
  await ed.getByLabel(/Reason for this change/).fill("clearer first answer");
  await ed.getByRole("button", { name: "Save draft" }).click();
  await expect(ed.locator(".admin-status")).toHaveText("Draft saved. It is not live.");
  expect(sent).toEqual([{ locale: "en", items: [{ title: "Where should I start?", body: "Start with Explore, or ask the guide." }, builtIn[1]], reason: "clearer first answer" }]);
  await expect(ed.getByText("Showing the saved draft. It is not live.")).toBeVisible();
  await expect(ed.getByRole("button", { name: "Publish draft" })).toHaveCount(0);
  await noSerious(page, "faq editor");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// P6.0/P6.1: home page text in both languages, saved as a draft; Admin cannot publish; keyboard only.
test("admin: Admin edits the home page text in both languages by keyboard; no publish for Admin", async ({ page }) => {
  const field = (name, label) => ({ name, kind: "text", max: 200, required: true, label: { en: label, ar: label } });
  const fields = [field("kicker", "Small line above the title"), field("intro", "Intro under the title")];
  const builtIn = { en: { kicker: "THE FRONT DOOR", intro: "Hello" }, ar: { kicker: "الباب", intro: "مرحبا" } };
  let draft = null;
  const sent = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.admin@example.test", displayName: "E2E", role: "admin", permissions: ["pages:view", "pages:edit-draft", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/content/entry" && req.method() === "GET") return json(200, { data: { key: "home", fields, builtIn, published: null, draft, versions: [] } });
    if (p === "/api/v1/admin/content/entry" && req.method() === "PUT") { const b = req.postDataJSON(); sent.push(b); draft = b.values; return json(200, { data: { saved: true } }); }
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin/pages");
  const ed = page.locator(".admin-content-editor");
  const ar = ed.getByLabel("Small line above the title (Arabic)");
  await expect(ar).toHaveValue("الباب");
  await expect(ar).toHaveAttribute("dir", "rtl");
  await ar.focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("البوابة الذكية");
  await ed.getByLabel(/Reason for this change/).focus();
  await page.keyboard.type("new Arabic line");
  await page.keyboard.press("Enter");
  await expect(ed.locator(".admin-status")).toHaveText("Draft saved. It is not live.");
  expect(sent[0].key).toBe("home");
  expect(sent[0].values.ar.kicker).toBe("البوابة الذكية");
  expect(sent[0].values.en.kicker).toBe("THE FRONT DOOR");
  await expect(ed.getByText("You are editing a saved draft. It is not live.")).toBeVisible();
  await expect(ed.locator(".admin-content-preview")).toContainText("البوابة الذكية");
  await expect(ed.getByRole("button", { name: "Publish" })).toHaveCount(0);
  await noSerious(page, "home text editor");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// R20 round 4 (PR 71 and PR 73 lows): the palette names the opened section; closing a
// toast moves focus to the next toast, never to nothing.
test("admin: palette announces the opened section; toast Close keeps focus on the page", async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), async (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "e2e.owner@example.test", displayName: "E2E", role: "super_admin", permissions: ["health:view", "flags:view", "flags:manage", "overview:view"] }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/flags" && route.request().method() === "PATCH") return json(200, { data: { key: "pwa_install", enabled: false, changed: true } });
    if (p === "/api/v1/admin/flags") return json(200, { data: { flags: [{ key: "pwa_install", enabled: true, stored: false, updatedBy: null, updatedAt: null }] } });
    if (p === "/api/v1/admin/health") return json(200, { data: { status: "ok", checks: [] } });
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.addInitScript(() => { try { window.localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); } catch {} });
  await page.goto("/admin");
  if (await page.locator(".admin-tour").count()) await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: "Search sections" }).click();
  await page.keyboard.type("switches");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-palette-note]")).toHaveText("Opened: Site switches.");

  const card = page.locator(".admin-flags");
  for (const why of ["first change reason", "second change reason"]) {
    await card.getByRole("button", { name: /Turn off/ }).click();
    await card.getByLabel("Reason", { exact: true }).fill(why);
    await card.locator("[data-reason-confirm] button[type=submit]").click();
    await expect(card.getByRole("button", { name: /Turn off/ })).toBeVisible();
  }
  const closes = page.locator(".admin-toast-close");
  await expect(closes).toHaveCount(1);
  await closes.first().click();
  // Focus moves on the next tick (after the toast is removed), so wait for it.
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe("MAIN");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// Redesign P2.3: on every screen the Arabic admin shows no English words, except names, e-mails,
// URLs, IDs and codes (anything inside bdi, code, kbd or a dir="ltr" element is left out).
test("admin: Arabic screens contain no English UI words", async ({ browser, baseURL }) => {
  const SCREENS = ["overview", "leads", "privacy-requests", "pages", "announcements", "products", "plans", "site-switches", "page-feedback", "policies", "consent-records", "staff", "roles", "status", "email-queue", "activity-log", "my-account"];
  const PERMS = [...ALL_PERMS, "pages:view", "pages:edit-draft", "pages:publish", "flags:view", "flags:manage", "pricing:view", "pricing:edit-draft", "pricing:publish"];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: "usam-locale", value: "ar", url: baseURL }]);
  await context.addInitScript(() => { try { window.localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); } catch {} });
  const page = await context.newPage();
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), (route) => {
    const me = new URL(route.request().url()).pathname === "/api/v1/admin/auth/me";
    const body = me
      ? { data: { user: { email: "e2e.owner@example.test", displayName: "E2E", role: "super_admin", permissions: PERMS }, mfa: { enabled: true, required: true, setupRequired: false } } }
      : { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } };
    return route.fulfill({ status: me ? 200 : 503, contentType: "application/json", body: JSON.stringify(body) });
  });
  const ALLOWED = [/\b(?:[\w-]+\.)+[a-z]{2,}\b/g, /\bUSAM\b/g, /\bEnglish\b/g, /\b(?:Ctrl|Cmd|CSV|API|URL|JSON|QR|UTC|ID|MFA|JavaScript|https)\b/g];
  for (const slug of SCREENS) {
    await page.goto(`/admin/${slug}`);
    await expect(page.locator("#admin-page-title")).toBeVisible();
    await page.waitForTimeout(400);
    const text = await page.evaluate(() => {
      const root = document.querySelector(".admin-shell").cloneNode(true);
      root.querySelectorAll('bdi, code, kbd, [dir="ltr"], [lang="en"], script, style').forEach((el) => el.remove());
      return root.innerText ?? root.textContent ?? "";
    });
    let t = text;
    for (const re of ALLOWED) t = t.replace(re, " ");
    const words = t.match(/[A-Za-z]{2,}/g) ?? [];
    expect(words, `English words on /admin/${slug}`).toEqual([]);
  }
  await context.close();
});
