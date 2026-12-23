// LM-TST-04 (S-03, S-08) in a real browser. Needs no staff account: the admin
// API is opened with no session, and a role is faked in the browser the way
// e2e/admin.spec.mjs does (auth/me answered in the page only; every other
// admin call gets 503). No server or account change.
import { test, expect } from "@playwright/test";

let ipSeq = 0;
const nextIp = () => `10.79.${Math.floor(++ipSeq / 250)}.${(ipSeq % 250) + 1}`;
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "X-Real-IP": nextIp() });
});

const API = ["leads", "leads/export", "privacy-requests", "consent", "outbox", "policies?type=terms", "audit", "overview", "health", "staff"];
const AGENT = ["leads:view", "leads:assign", "leads:update-status", "overview:view"];
const ALL = [...AGENT, "privacy_requests:view", "consent:view", "outbox:view", "policies:view", "audit:view", "health:view", "staff:view"];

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

test("S-03: an admin API URL opened with no session shows an error and no data", async ({ page }) => {
  for (const p of API) {
    const res = await page.request.get(`/api/v1/admin/${p}`, { headers: { "X-Real-IP": nextIp(), "x-export-reason": "e2e%20check" } });
    expect([401, 403], p).toContain(res.status());
    const text = await res.text();
    expect(Object.keys(JSON.parse(text)), p).toEqual(["error"]);
  }
  // The address bar: the browser shows the JSON error, not a page with data.
  const nav = await page.goto("/api/v1/admin/audit");
  expect([401, 403]).toContain(nav.status());
  // The body is the error object and nothing else (a stronger check than "no entries key").
  expect(Object.keys(JSON.parse(await nav.text()))).toEqual(["error"]);
});

test("S-03: a Lead Inbox Agent sees no Audit, Staff or Privacy tab and the palette finds none", async ({ page }) => {
  const nav = await asRole(page, "lead_inbox_agent", AGENT);
  await expect(nav.getByRole("link")).toHaveText(["Overview", "Leads", "My account"]);
  for (const name of ["Activity log", "Staff", "Privacy requests", "Consent records", "Email queue"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await page.keyboard.press("Control+K");
  const dialog = page.getByRole("dialog", { name: "Search sections" });
  await expect(dialog).toBeVisible();
  await page.keyboard.type("staff");
  await expect(dialog.getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { level: 1, name: "Activity log" })).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("S-08: when the server fails, Overview and Leads show an error, not a zero or an empty list", async ({ page }) => {
  const nav = await asRole(page, "super_admin", ALL);
  const overview = page.locator(".admin-overview");
  await expect(overview.locator('[role="alert"]')).toBeVisible();
  await expect(overview.locator(".admin-card-value")).toHaveCount(0);

  await nav.getByRole("link", { name: "Leads" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Leads" })).toBeVisible();
  await page.getByRole("button", { name: "Show", exact: true }).click();
  const leads = page.locator(".admin-leads");
  await expect(leads.locator('[data-state="error"]')).toBeVisible();
  await expect(leads.locator('[data-state="empty"]')).toHaveCount(0);
  await expect(leads.locator(".admin-lead")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
