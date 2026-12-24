// LM-TST-08 / LND-FE-13: screenshots for a person to look at (REPORT-ONLY).
// Home, /explore, /contact, /for-enterprises and /admin (sign-in), English and Arabic, light and dark,
// 360x800 and 1280x900, reduced motion on. Files: test-results/screenshots/<route>-<locale>-<theme>-<width>.png
// under the repo root. CI uploads that folder as an artifact. There is no baseline and no pixel comparison:
// the test fails only when a page does not load.
// shortcut: /admin has no dark theme, so its "dark" shots only set the browser colour scheme; add a
// dark admin theme before reading those two as dark.
import { test, expect } from "@playwright/test";
import { join } from "node:path";

const OUT_DIR = join(process.cwd(), "test-results", "screenshots");
const ROUTES = [
  { name: "home", path: "/" },
  { name: "explore", path: "/explore" },
  { name: "contact", path: "/contact" },
  { name: "for-enterprises", path: "/for-enterprises" },
  { name: "admin", path: "/admin" },
];
const LOCALES = ["en", "ar"];
const THEMES = ["light", "dark"];
const SIZES = [
  { width: 360, height: 800 },
  { width: 1280, height: 900 },
];

let ipSeq = 0;

for (const route of ROUTES) {
  for (const locale of LOCALES) {
    for (const theme of THEMES) {
      for (const size of SIZES) {
        test(`screenshot ${route.name} ${locale} ${theme} ${size.width}`, async ({ browser, baseURL }) => {
          ipSeq += 1;
          const context = await browser.newContext({
            viewport: size,
            reducedMotion: "reduce",
            colorScheme: theme,
            extraHTTPHeaders: { "X-Real-IP": `10.90.0.${ipSeq}` },
          });
          try {
            await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
            // The site restores its saved language and theme from localStorage after it loads.
            await context.addInitScript(
              ([l, t]) => {
                try {
                  localStorage.setItem("usam-locale", l);
                  localStorage.setItem("usam-theme", t);
                } catch {
                  // storage blocked: the shot still shows the cookie language
                }
              },
              [locale, theme],
            );
            const page = await context.newPage();
            const response = await page.goto(baseURL + route.path);
            expect(response?.status(), `${route.path} status`).toBe(200);
            if (route.name === "admin") {
              await expect(page.locator(".admin-form #passphrase")).toBeVisible();
            } else {
              await expect(page.locator("h1").first()).toBeVisible();
              // A dark shot must really be dark: no silent fallback to light (the admin branch above has no site theme).
              await page.waitForSelector(theme === "dark" ? ".usam-app.usam-dark" : ".usam-app.theme-light", { timeout: 10_000 });
            }
            await page.evaluate(() => document.fonts.ready);
            await page.screenshot({
              path: join(OUT_DIR, `${route.name}-${locale}-${theme}-${size.width}.png`),
              fullPage: true,
            });
          } finally {
            await context.close();
          }
        });
      }
    }
  }
}

// Redesign deliverable (P1 to P7): signed-in admin screens, EN and AR, light and dark, 390 and 1280.
// The admin API is faked in the browser (no real data). Files: test-results/screenshots/admin-<screen>-...png
const ADMIN_PERMS = ["leads:view", "leads:assign", "leads:update-status", "leads:export", "privacy_requests:view", "privacy_requests:answer", "consent:view", "outbox:view", "outbox:retry", "policies:view", "policies:edit-draft", "policies:publish", "audit:view", "overview:view", "health:view", "staff:view", "staff:manage", "pages:view", "pages:edit-draft", "pages:publish", "flags:view", "flags:manage"];
const ADMIN_SCREENS = ["overview", "leads", "leads/11", "pages", "announcements", "products", "site-switches", "page-feedback", "staff", "my-account"];
const now = () => new Date().toISOString();
const lead = { id: 11, reference: "USAM-DEMO11", createdAt: "2026-12-20 09:00:00", kind: "enterprise", status: "received", name: "Sara Ahmed", email: "sara@example.test", organization: "Demo Org", message: "We would like a training plan for 40 people.", assignedStaffId: null };
async function fakeAdmin(page) {
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    const json = (body) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: body }) });
    if (p === "/api/v1/admin/auth/me") return json({ user: { email: "owner@example.test", displayName: "Owner", role: "super_admin", permissions: ADMIN_PERMS, language: null }, mfa: { enabled: true, required: true, setupRequired: false } });
    if (p === "/api/v1/admin/overview") return json({ asOf: now(), cards: [{ id: "new_leads", ok: true, value: 3 }, { id: "open_privacy_requests", ok: true, value: 1 }, { id: "failed_outbox", ok: true, value: 0 }, { id: "last_audit", ok: true, value: now() }], attention: [{ id: "unassigned_leads", ok: true, count: 2, section: "leads", search: "?status=received&assignee=none" }, { id: "privacy_deadline", ok: true, count: 1, section: "privacy", search: "" }], trends: [{ id: "leads", ok: true, days7: 5, before7: 3, days30: 14, before30: 11, section: "leads", search: "" }], mine: { ok: true, count: 1, section: "leads", search: "?assignee=1" }, recent: { ok: true, rows: [{ id: 1, ts: now(), action: "leads:update-status", result: "success" }] } });
    if (p === "/api/v1/admin/leads") return json({ count: 1, leads: [lead] });
    if (p === "/api/v1/admin/leads/assign") return json({ staff: [{ id: 5, displayName: "Badr" }] });
    if (p === "/api/v1/admin/leads/notes") return json({ notes: [{ id: 1, author: "Badr", staffId: 5, body: "Called, waiting for dates. @Owner", createdAt: now(), mentions: [{ id: 1, name: "Owner" }] }] });
    if (p === "/api/v1/admin/feedback") return json({ pages: [{ contentId: "faq-1", yes: 12, no: 2 }, { contentId: "docs:getting-started/what-is-usam", yes: 7, no: 1 }] });
    if (p === "/api/v1/admin/staff") return json({ count: 1, staff: [{ id: 2, displayName: "Badr", email: "badr@example.test", role: "admin", mfaEnabled: true, status: "active", lockedUntil: null, createdAt: "2026-12-01T10:00:00Z", lastSignInAt: now() }] });
    if (p === "/api/v1/admin/flags") return json({ flags: [{ key: "pwa_install", enabled: true, stored: false, updatedBy: null, updatedAt: null }, { key: "announcement_banner", enabled: true, stored: false, updatedBy: null, updatedAt: null }, { key: "contact_form", enabled: true, stored: false, updatedBy: null, updatedAt: null }, { key: "maintenance", enabled: false, stored: false, updatedBy: null, updatedAt: null }] });
    if (p === "/api/v1/admin/content/entry") {
      const key = u.searchParams.get("key") ?? "home";
      const f = (name, label, kind = "text", extra = {}) => ({ name, kind, max: 300, required: true, label: { en: label, ar: label }, ...extra });
      const fields = key === "announcement" ? [f("text", "Text"), f("linkLabel", "Link text", "text", { required: false }), f("linkUrl", "Link", "url", { shared: true, required: false })] : [f("title", "Title"), f("intro", "Intro", "long")];
      const en = Object.fromEntries(fields.map((x) => [x.name, x.kind === "url" ? "https://usamif.com/news" : `Sample ${x.name}`]));
      const ar = Object.fromEntries(fields.map((x) => [x.name, x.kind === "url" ? "https://usamif.com/news" : `نص ${x.name}`]));
      return json({ key, fields, builtIn: { en, ar }, published: null, draft: null, versions: [] });
    }
    return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "unavailable", message: "demo", retryable: true, requestId: "demo" } }) });
  });
}
for (const screen of ADMIN_SCREENS) {
  for (const locale of LOCALES) {
    for (const theme of THEMES) {
      for (const width of [390, 1280]) {
        test(`screenshot admin ${screen} ${locale} ${theme} ${width}`, async ({ browser, baseURL }) => {
          const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", colorScheme: theme });
          try {
            await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
            await context.addInitScript(([t]) => { try { localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); localStorage.setItem("usam-admin-theme", t); } catch {} }, [theme]);
            const page = await context.newPage();
            await fakeAdmin(page);
            await page.goto(`${baseURL}/admin/${screen}`);
            await expect(page.locator("#admin-page-title")).toBeVisible();
            await page.waitForTimeout(400);
            await page.screenshot({ path: join(OUT_DIR, `admin-${screen.replace("/", "-")}-${locale}-${theme}-${width}.png`), fullPage: true });
          } finally {
            await context.close();
          }
        });
      }
    }
  }
}
