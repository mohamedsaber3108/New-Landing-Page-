// Plans and prices in the admin: change a limit with no code, keep typed values on a conflict, and keep the Lead Inbox role out.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { catalogue, fxData, previewView, pricingData } from "./plans-fixture.mjs";

const OWNER = ["overview:view", "pricing:view", "pricing:edit-draft", "pricing:publish"];

async function open(browser, baseURL, { lang = "en", width = 1280, permissions = OWNER, role = "super_admin", put = () => 200 } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addCookies([{ name: "usam-locale", value: lang, url: baseURL }]);
  await context.addInitScript(() => { try { localStorage.setItem("usam-admin-tour-v1", JSON.stringify(["*"])); } catch {} });
  const page = await context.newPage();
  const state = { content: catalogue(), revision: 1, sent: [], reads: 0 };
  await page.route((url) => url.pathname.startsWith("/api/v1/admin/"), (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (p.endsWith("/auth/me")) return json(200, { data: { user: { email: "e2e@example.test", displayName: "E2E", role, permissions, language: null }, mfa: { enabled: true, required: true, setupRequired: false } } });
    if (p.endsWith("/admin/fx")) return json(200, { data: fxData() });
    if (p.endsWith("/admin/pricing")) {
      if (new URL(req.url()).searchParams.has("preview")) return json(200, { data: { view: previewView() } });
      if (req.method() === "GET") { state.reads += 1; return json(200, { data: pricingData(state.content, state.revision) }); }
      const body = req.postDataJSON();
      state.sent.push({ method: req.method(), body });
      const status = put();
      if (status !== 200) return json(status, { error: { code: "conflict", message: "The draft changed.", retryable: false, requestId: "e2e" } });
      state.content = body.content;
      state.revision += 1;
      return json(200, { data: { saved: true, revision: state.revision } });
    }
    return json(503, { error: { code: "unavailable", message: "e2e", retryable: true, requestId: "e2e" } });
  });
  await page.goto("/admin/plans");
  return { context, page, state };
}

const courses = (page) => page.getByRole("spinbutton", { name: "Courses each month, Pro: Number" });

test("a limit goes from 2 to 3 and is saved as a draft", async ({ browser, baseURL }) => {
  const { context, page, state } = await open(browser, baseURL);
  await page.getByRole("button", { name: "Edit a product" }).click();
  await expect(courses(page)).toHaveValue("2");
  await courses(page).fill("3");
  await page.getByLabel(/Reason for this change/).fill("Three courses in Pro");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved. It is not live.")).toBeVisible();
  expect(state.sent).toHaveLength(1);
  expect(state.sent[0].body.revision).toBe(1);
  expect(state.sent[0].body.content.products[0].features[0].values.pro).toBe(3);
  await expect(courses(page)).toHaveValue("3");
  await context.close();
});

test("a conflict keeps the typed values on the screen", async ({ browser, baseURL }) => {
  const { context, page } = await open(browser, baseURL, { put: () => 409 });
  await page.getByRole("button", { name: "Edit a product" }).click();
  await courses(page).fill("4");
  await page.getByLabel(/Reason for this change/).fill("Four courses in Pro");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Somebody saved this draft after you opened it.")).toBeVisible();
  await expect(courses(page)).toHaveValue("4");
  await page.getByRole("button", { name: "Load the latest draft" }).click();
  await expect(courses(page)).toHaveValue("2");
  await context.close();
});

test("the Lead Inbox role cannot open the plans", async ({ browser, baseURL }) => {
  const { context, page, state } = await open(browser, baseURL, { role: "lead_inbox_agent", permissions: ["leads:view"] });
  await expect(page.locator(".admin-shell")).toBeVisible();
  await expect(page.locator(".admin-plans")).toHaveCount(0);
  await expect(page.locator('a[href="/admin/plans"]')).toHaveCount(0);
  expect(state.reads).toBe(0);
  await context.close();
});

for (const lang of ["en", "ar"]) {
  for (const width of [390, 1280]) {
    test(`every plans tab: no axe findings and no sideways scroll, ${lang}, ${width}px`, async ({ browser, baseURL }) => {
      const { context, page } = await open(browser, baseURL, { lang, width });
      const tabs = page.locator('.admin-plans > [role="group"] button');
      await expect(tabs).toHaveCount(6);
      for (let i = 0; i < 6; i += 1) {
        await tabs.nth(i).click();
        if (i === 1) {
          await page.locator(".admin-plans-card:visible summary").first().click();
          await page.locator(".admin-plans-row").first().click();
          await expect(page.locator(".admin-plans-card:visible")).toHaveCount(width === 390 ? 1 : 2);
        }
        await page.waitForTimeout(200);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `tab ${i}`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `sideways scroll on tab ${i}`).toBe(true);
        if (process.env.PLANS_SHOTS) await page.screenshot({ path: `${process.env.PLANS_SHOTS}/plans-${lang}-${width}-${i}.jpg`, type: "jpeg", quality: 60, fullPage: true });
      }
      await context.close();
    });
  }
}
