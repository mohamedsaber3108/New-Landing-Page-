// LM-FE-07 / LM-TST-06: accessibility pass on every main page (e2e job, blocking).
// 1. axe (WCAG 2.0/2.1 A+AA and 2.2 AA): no critical or serious finding, EN and AR, light and dark.
// 2. Keyboard: every Tab stop shows a focus indicator; buttons and links outside running
//    text are at least 24x24 CSS px (WCAG 2.5.8). Inline links inside a sentence are skipped.
// 3. Reflow: no horizontal scroll at 320 px (1280 at 400%) and 640 px (1280 at 200%).
// Reduced motion is on so intro and drift animations cannot colour a scan.
// noSerious is the same check as in e2e/admin.spec.mjs (that file does not export it).
// shortcut: footer legal links are read from the page; add new main pages to BASE_PAGES.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const BASE_PAGES = ["/", "/about", "/contact", "/explore", "/status", "/privacy-requests", "/legal", "/cookies", "/admin"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const LOCALES = ["en", "ar"];

test.use({ reducedMotion: "reduce" });

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.82.0.${ipSeq}` });
});

async function prepare(context, baseURL, locale, theme) {
  await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
  await context.addInitScript(([l, t]) => {
    try { localStorage.setItem("usam-locale", l); localStorage.setItem("usam-theme", t); } catch {}
  }, [locale, theme]);
}

async function load(page, path) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("h1").first().waitFor();
}

// The site restores the saved theme after hydration; click the toggle if it did not.
async function ensureTheme(page, theme) {
  if (theme !== "dark" || (await page.locator(".usam-app").count()) === 0) return;
  const dark = page.locator(".usam-app.theme-dark");
  await dark.waitFor({ timeout: 3000 }).catch(() => {});
  if ((await dark.count()) === 0) {
    await page.locator("button.icon-button").first().click();
    await expect(dark).toHaveCount(1);
  }
}

let cachedPaths;
async function pagePaths(page) {
  if (cachedPaths) return cachedPaths;
  await load(page, "/");
  const legal = await page.evaluate(() =>
    [...document.querySelectorAll(".footer-legal a[href^='/']")].map((a) => a.getAttribute("href").split("#")[0]));
  cachedPaths = [...new Set([...BASE_PAGES, ...legal])];
  return cachedPaths;
}

/** critical AND serious fail (colour contrast is "serious"). */
async function noSerious(page, label) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations
    .filter((v) => v.impact === "critical" || v.impact === "serious")
    .map((v) => `${label}: ${v.id} (${v.impact}) ${v.nodes.length} node(s) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

for (const locale of LOCALES) {
  for (const theme of ["light", "dark"]) {
    test(`axe: no critical or serious on any main page (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
      test.setTimeout(300_000);
      await prepare(context, baseURL, locale, theme);
      const problems = [];
      for (const path of await pagePaths(page)) {
        await load(page, path);
        await ensureTheme(page, theme);
        problems.push(...(await noSerious(page, `${path} [${locale} ${theme}]`)));
      }
      expect(problems, "axe critical/serious").toEqual([]);
    });
  }
}

// Tab stops with no outline and no box-shadow.
async function focusProblems(page) {
  const out = [];
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  for (let i = 0; i < 150; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return { end: true };
      if (el.hasAttribute("data-a11y-seen")) return { end: true };
      el.setAttribute("data-a11y-seen", "1");
      const cs = getComputedStyle(el);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      const shadow = !!cs.boxShadow && cs.boxShadow !== "none";
      const name = el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : "") + " \"" + (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30) + "\"";
      return { end: false, ok: outline || shadow, name };
    });
    if (info.end) break;
    if (!info.ok) out.push(info.name);
  }
  return out;
}

// Controls under 24x24 that are not links inside a sentence (WCAG 2.5.8).
async function smallTargets(page) {
  return page.evaluate(() => {
    const sel = "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link]";
    const out = [];
    for (const el of document.querySelectorAll(sel)) {
      if (el.disabled || el.closest(".sr-only,.skip-link")) continue;
      if (el.checkVisibility && !el.checkVisibility()) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const cs = getComputedStyle(el);
      const text = (el.textContent || "").trim();
      const inSentence = cs.display === "inline" && el.parentElement && (el.parentElement.textContent || "").trim().length > text.length + 2;
      if (inSentence) continue;
      if (r.width < 23.5 || r.height < 23.5) {
        out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""} "${text.slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return out;
  });
}

for (const locale of LOCALES) {
  test(`keyboard: focus indicator and 24 px targets on every main page (${locale})`, async ({ page, context, baseURL }) => {
    test.setTimeout(300_000);
    await prepare(context, baseURL, locale, "light");
    const problems = [];
    for (const path of await pagePaths(page)) {
      await load(page, path);
      for (const n of await smallTargets(page)) problems.push(`${path} [${locale}] small target: ${n}`);
      for (const n of await focusProblems(page)) problems.push(`${path} [${locale}] no focus indicator: ${n}`);
    }
    expect(problems, "keyboard and target size").toEqual([]);
  });
}

// 320 px is 1280 px at 400% zoom; 640 px is 1280 px at 200%.
for (const locale of LOCALES) {
  for (const width of [320, 640]) {
    test(`reflow: no horizontal scroll at ${width} px (${locale})`, async ({ page, context, baseURL }) => {
      test.setTimeout(300_000);
      await prepare(context, baseURL, locale, "light");
      await page.setViewportSize({ width, height: 800 });
      const problems = [];
      for (const path of await pagePaths(page)) {
        await load(page, path);
        const over = await page.evaluate(() => { const e = document.scrollingElement; return e.scrollWidth - e.clientWidth; });
        if (over > 1) problems.push(`${path} [${locale} ${width}px] scrollWidth is ${over}px wider than the window`);
        // Soft signal only: .usam-app clips overflow, so scrollWidth can hide cut-off content.
        const clipped = await page.evaluate(() => {
          const w = document.documentElement.clientWidth;
          const names = new Set();
          for (const el of document.querySelectorAll(".usam-app *")) {
            const cs = getComputedStyle(el);
            if (cs.position === "fixed" || cs.display === "none" || cs.visibility === "hidden") continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || (r.right <= w + 1 && r.left >= -1)) continue;
            let p = el.parentElement;
            let inScroller = false;
            while (p && !p.classList.contains("usam-app")) {
              const o = getComputedStyle(p);
              if (/(auto|scroll|hidden|clip)/.test(o.overflowX) || o.position === "fixed") { inScroller = true; break; }
              p = p.parentElement;
            }
            if (!inScroller) names.add(el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0]);
          }
          return [...names].slice(0, 8);
        });
        if (clipped.length) test.info().annotations.push({ type: `clipped ${path} ${locale} ${width}`, description: clipped.join(", ") });
      }
      expect(problems, "reflow").toEqual([]);
    });
  }
}
