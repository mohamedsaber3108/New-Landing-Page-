// Redesign P4.5: axe on every admin screen, English and Arabic, light and dark, desktop and 390 px: zero violations
// of any impact. The admin API is answered in the browser (no account, no server change): who is signed in comes from
// auth/me; the overview and the lists get small real-looking answers; everything else answers 503, which shows the
// error state of that screen (also checked).
import { pricingData } from "./plans-fixture.mjs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SCREENS = ["overview", "leads", "privacy-requests", "pages", "announcements", "products", "plans", "site-switches", "page-feedback", "policies", "consent-records", "staff", "roles", "status", "email-queue", "activity-log", "my-account"];
const PERMS = ["leads:view", "leads:assign", "leads:update-status", "privacy_requests:view", "privacy_requests:assign", "privacy_requests:answer", "privacy_requests:close", "consent:view", "outbox:view", "outbox:retry", "policies:view", "policies:edit-draft", "policies:publish", "audit:view", "overview:view", "health:view", "staff:view", "staff:manage", "leads:export", "pages:view", "pages:edit-draft", "pages:publish", "flags:view", "flags:manage", "pricing:view", "pricing:edit-draft", "pricing:publish"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

async function mock(page) {
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p === "/api/v1/admin/auth/me") return json(200, { data: { user: { email: "owner@example.test", displayName: "E2E Owner", role: "super_admin", permissions: PERMS, language: null }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p === "/api/v1/admin/overview") return json(200, { data: { asOf: new Date().toISOString(), cards: [{ id: "new_leads", ok: true, value: 7 }, { id: "open_privacy_requests", ok: true, value: 2 }, { id: "failed_outbox", ok: true, value: 0 }, { id: "last_audit", ok: true, value: new Date().toISOString() }, { id: "helpful_yes", ok: true, value: 31 }, { id: "helpful_no", ok: true, value: 4 }], attention: [{ id: "unassigned_leads", ok: true, count: 3, section: "leads", search: "?status=received&assignee=none" }, { id: "failed_outbox", ok: false, section: "outbox", search: "" }, { id: "products_down", ok: true, count: 0, section: "health", search: "" }], trends: [{ id: "leads", ok: true, days7: 5, before7: 2, days30: 12, before30: 9, section: "leads", search: "" }], mine: { ok: true, count: 2, section: "leads", search: "?assignee=1" }, recent: { ok: true, rows: [{ id: 1, ts: new Date().toISOString(), action: "leads:view", result: "success" }] } } });
    if (p === "/api/v1/admin/pricing") return json(200, { data: pricingData() });
    if (p === "/api/v1/admin/feedback") return json(200, { data: { pages: [{ contentId: "faq-1", yes: 8, no: 2 }, { contentId: "docs:help/faq", yes: 1, no: 0 }] } });
    if (p === "/api/v1/admin/content/entry") {
      const key = new URL(route.request().url()).searchParams.get("key") ?? "home";
      const text = (name, kind = "text", extra = {}) => ({ name, kind, max: 200, required: true, label: { en: name, ar: name }, ...extra });
      const fields = key === "announcement" ? [text("text"), text("linkLabel", "text", { required: false }), text("linkUrl", "url", { shared: true, required: false }), text("startsAt", "datetime", { shared: true, required: false })] : key.startsWith("product_") ? [text("description", "long"), text("tags", "lines"), text("siteUrl", "url", { shared: true })] : [text("title"), text("intro", "long")];
      const vals = Object.fromEntries(fields.map((f) => [f.name, f.kind === "url" ? "https://usamif.com" : "x " + f.name]));
      return json(200, { data: { key, fields, builtIn: { en: vals, ar: vals }, published: null, draft: null, versions: [{ id: 2, locale: "ar", publishedAt: "2026-12-20T10:00:00.000Z", publishedBy: "staff:1", values: vals }, { id: 1, locale: "en", publishedAt: "2026-12-20T10:00:00.000Z", publishedBy: "staff:1", values: vals }] } });
    }
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
}

for (const lang of ["en", "ar"]) {
  for (const scheme of ["light", "dark"]) {
    for (const [w, h] of [[1280, 800], [390, 844]]) {
      test(`admin axe: every screen, ${lang}, ${scheme}, ${w}px`, async ({ browser, baseURL }) => {
        const context = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
        await context.addCookies([{ name: "usam-locale", value: lang, url: baseURL }]);
        await context.addInitScript(([s]) => { try { localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); localStorage.setItem("usam-admin-theme", s); } catch {} }, [scheme]);
        const page = await context.newPage();
        await mock(page);
        for (const slug of SCREENS) {
          await page.goto(`/admin/${slug}`);
          await expect(page.locator("#admin-page-title")).toBeVisible();
          await page.waitForTimeout(500);
          const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
          expect(violations.map((v) => `${v.id} (${v.impact}): ${v.help} [${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}]`), `axe on /admin/${slug}`).toEqual([]);
          // No sideways scroll at this width.
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `sideways scroll on /admin/${slug}`).toBe(true);
        }
        await context.close();
      });
    }
  }
}

// P4.3: WCAG 1.4.10 reflow at 320 px (1280 px at 400% zoom) and 1.4.12 text spacing
// (line height 1.5, paragraph spacing 2em, letter spacing 0.12em, word spacing 0.16em).
// Every screen: no sideways scroll, and no text cut off inside a box that hides overflow.
const SPACING = "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}";
for (const lang of ["en", "ar"]) {
  test(`admin reflow 320px and text spacing, ${lang}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 720 } });
    await context.addCookies([{ name: "usam-locale", value: lang, url: baseURL }]);
    await context.addInitScript(() => { try { localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); } catch {} });
    const page = await context.newPage();
    await mock(page);
    for (const slug of SCREENS) {
      await page.goto(`/admin/${slug}`);
      await expect(page.locator("#admin-page-title")).toBeVisible();
      await page.addStyleTag({ content: SPACING });
      await page.waitForTimeout(200);
      // On failure, name the widest elements so the cause is in the log.
      const wide = await page.evaluate(() => (document.documentElement.scrollWidth <= window.innerWidth + 1 ? [] : [...document.querySelectorAll("body *")]
        .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1 || e.getBoundingClientRect().left < -1)
        .slice(-6).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} "${(e.textContent || "").trim().slice(0, 30)}"`)));
      expect(wide, `sideways scroll on /admin/${slug}`).toEqual([]);
      const clipped = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll("main p, main h1, main h2, main h3, main label, main button, main a, main dd")) {
          const s = getComputedStyle(el);
          if (el.closest("[hidden],.sr-only") || s.display === "none" || s.visibility === "hidden") continue;
          if ((s.overflow === "hidden" || s.overflowY === "hidden") && el.scrollHeight > el.clientHeight + 2) out.push(el.textContent.trim().slice(0, 40));
        }
        return out;
      });
      expect(clipped, `text cut off on /admin/${slug}`).toEqual([]);
    }
    await context.close();
  });
}
