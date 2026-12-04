// LM-FE-07 / LM-TST-06: accessibility pass on every main page (e2e job, blocking).
// 1. axe (WCAG 2.0/2.1 A+AA and 2.2 AA): no critical or serious finding, EN and AR, light and dark.
// 2. Keyboard: every Tab stop shows a focus indicator (focused style differs from unfocused,
//    or a visible outline), and Tab order loops back; buttons and links are at least
//    24x24 CSS px (WCAG 2.5.8). Only a link inside a sentence (parent p, li, dd, td or span
//    with at least 3 words of non-control text) is exempt (2.5.8 spacing/inline exception).
// 3. Reflow: no horizontal scroll at 320 px (1280 at 400%) and 640 px (1280 at 200%), and no
//    content cut off by the .usam-app clip (checked with the clip turned off).
// Reduced motion is on so intro and drift animations cannot colour a scan.
// noSerious is the same check as in e2e/admin.spec.mjs (that file does not export it).
// shortcut: footer legal links are read from the page; add new main pages to BASE_PAGES.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const BASE_PAGES = ["/", "/about", "/contact", "/explore", "/status", "/privacy-requests", "/legal", "/cookies", "/admin"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const LOCALES = ["en", "ar"];
// shortcut: copied from lib/copy/en.ts and ar.ts (nav.dark / nav.light); update both if the copy changes.
const THEME_TOGGLE = {
  en: { dark: "Use dark mode", light: "Use light mode" },
  ar: { dark: "تفعيل الوضع الداكن", light: "تفعيل الوضع الفاتح" },
};
// :root --surface (#f7f8f6), the light .usam-app background.
const LIGHT_SURFACE = "rgb(247, 248, 246)";
const SITE_ROOT = ".usam-app:not(.guide-dialog)";
const MAX_TAB_STOPS = 400;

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

// Ready = DOM parsed, scripts loaded, intro not playing (skipped with its own button if it
// is), and the page h1 inside the main landmark (body when a page has none) is visible.
async function load(page, path) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("load");
  const skip = page.locator(".intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.waitForFunction(() => {
    if (document.documentElement.getAttribute("data-intro") === "play") return false;
    const root = document.querySelector("main,[role=main]") || document.body;
    const h1 = root.querySelector("h1");
    if (!h1) return false;
    const r = h1.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(h1).visibility !== "hidden";
  });
}

// The site restores the saved theme after hydration; click the named toggle if it did not.
async function ensureTheme(page, locale, theme) {
  if (theme !== "dark" || (await page.locator(SITE_ROOT).count()) === 0) return;
  const dark = page.locator(`${SITE_ROOT}.theme-dark`);
  await dark.waitFor({ timeout: 3000 }).catch(() => {});
  if ((await dark.count()) === 0) {
    const toggle = page.getByRole("button", { name: THEME_TOGGLE[locale].dark, exact: true });
    await expect(toggle).toHaveCount(1);
    // A click before hydration does nothing, so retry until the class is there.
    await expect(async () => {
      if ((await dark.count()) === 0) await toggle.click();
      await expect(dark).toHaveCount(1, { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
  }
  await expect(page.getByRole("button", { name: THEME_TOGGLE[locale].light, exact: true })).toHaveCount(1);
  // The theme class sits on .usam-app (not html/body); html gets color-scheme.
  const look = await page.evaluate((sel) => ({
    scheme: document.documentElement.style.colorScheme,
    bg: getComputedStyle(document.querySelector(sel)).backgroundColor,
  }), SITE_ROOT);
  expect(look.scheme, "html color-scheme").toBe("dark");
  expect(look.bg, ".usam-app background in dark").not.toBe(LIGHT_SURFACE);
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

/** Wait until short CSS animations and transitions (fades, colour changes after hydration) are done,
 *  so axe never reads a colour half-way through a change. Long decorative loops (over 2 s) are ignored. */
async function settled(page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => {
    const d = Number(a.effect?.getTiming?.().duration) || 0;
    return a.playState !== "running" || d > 2000;
  }), null, { timeout: 5000 }).catch(() => {});
}

/** critical AND serious fail (colour contrast is "serious"). */
async function noSerious(page, label) {
  await settled(page);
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
        await ensureTheme(page, locale, theme);
        problems.push(...(await noSerious(page, `${path} [${locale} ${theme}]`)));
      }
      expect(problems, "axe critical/serious").toEqual([]);
    });
  }
}

// Tab stops whose focused look is the same as their unfocused look (and no outline).
async function focusProblems(page) {
  const out = [];
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  let reachedEnd = false;
  for (let i = 0; i < MAX_TAB_STOPS; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return { end: true };
      if (el.hasAttribute("data-a11y-seen")) return { end: true };
      el.setAttribute("data-a11y-seen", "1");
      const read = () => {
        const cs = getComputedStyle(el);
        return { style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor, shadow: cs.boxShadow };
      };
      const focused = read();
      el.blur();
      const rest = read();
      el.focus({ preventScroll: true });
      const changed = focused.style !== rest.style || focused.width !== rest.width
        || focused.color !== rest.color || focused.shadow !== rest.shadow;
      const outline = focused.style !== "none" && parseFloat(focused.width) > 0;
      const name = el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : "") + " \"" + (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30) + "\"";
      return { end: false, ok: changed || outline, name };
    });
    if (info.end) { reachedEnd = true; break; }
    if (!info.ok) out.push(info.name);
  }
  if (!reachedEnd) out.push(`Tab order did not loop back within ${MAX_TAB_STOPS} stops`);
  return out;
}

// Controls under 24x24 that are not links inside a sentence (WCAG 2.5.8).
async function smallTargets(page) {
  return page.evaluate(() => {
    const sel = "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link]";
    const SENTENCE_PARENTS = new Set(["P", "LI", "DD", "TD", "SPAN"]);
    // Words in the parent that are not inside a link, button or other control.
    const sentenceWords = (el) => {
      const parent = el.parentElement;
      if (!parent || !SENTENCE_PARENTS.has(parent.tagName)) return 0;
      let text = "";
      const walk = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === Node.TEXT_NODE) text += " " + child.textContent;
          else if (child.nodeType === Node.ELEMENT_NODE && !child.matches(sel)) walk(child);
        }
      };
      walk(parent);
      return text.trim().split(/\s+/).filter(Boolean).length;
    };
    const out = [];
    for (const el of document.querySelectorAll(sel)) {
      if (el.disabled || el.closest(".sr-only,.skip-link")) continue;
      if (el.checkVisibility && !el.checkVisibility()) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      if (el.matches("a[href],[role=link]") && sentenceWords(el) >= 3) continue;
      if (r.width < 23.5 || r.height < 23.5) {
        const text = (el.textContent || "").trim();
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

// .usam-app clips overflow (overflow:clip), which hides cut-off content from scrollWidth.
// The check turns the clip off and hides only decorative layers (allowlist below).
const UNCLIP = `${SITE_ROOT}{overflow:visible!important}
.hero-reframe::before,.hero-reframe::after,.architecture-map::before,.platform-chapter::after,
.packages-section::after,.finish-section::after,.site-footer::after,.intro-skip{display:none!important}`;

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
        if ((await page.locator(SITE_ROOT).count()) === 0) continue;
        await page.addStyleTag({ content: UNCLIP });
        const clipped = await page.evaluate((sel) => {
          const doc = document.scrollingElement;
          const w = doc.clientWidth;
          const root = document.querySelector(sel);
          const names = new Set();
          for (const el of root.querySelectorAll("*")) {
            const cs = getComputedStyle(el);
            if (cs.position === "fixed" || cs.display === "none" || cs.visibility === "hidden") continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || (r.right <= w + 1 && r.left >= -1)) continue;
            // Content inside its own scroller or clip box (e.g. a sideways strip) is fine.
            let p = el.parentElement;
            let inScroller = false;
            while (p && p !== root) {
              const o = getComputedStyle(p);
              if (/(auto|scroll|hidden|clip)/.test(o.overflowX) || o.position === "fixed") { inScroller = true; break; }
              p = p.parentElement;
            }
            if (!inScroller) names.add(el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0]);
          }
          return { over: doc.scrollWidth - w, names: [...names].slice(0, 8) };
        }, SITE_ROOT);
        if (clipped.over > 1 || clipped.names.length) {
          problems.push(`${path} [${locale} ${width}px] content cut off by .usam-app (${clipped.over}px): ${clipped.names.join(", ")}`);
        }
      }
      expect(problems, "reflow").toEqual([]);
    });
  }
}
