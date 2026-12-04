// LM-FE-13 / LM-TST-07: layout-shift gate on the main pages (e2e job, BLOCKING).
// Total CLS must stay under 0.1 on each page, in English and Arabic, at 360x800 and 1280x800.
// LCP is printed for the log and not asserted (Lighthouse reports it in its own job).
// Reduced motion is on (same as the other specs) so the home intro cannot colour the number.
// shortcut: lab CLS on a local server with no network throttling; field CLS can differ.
import { test, expect } from "@playwright/test";

const PAGES = ["/", "/for-individuals", "/for-enterprises", "/government", "/explore", "/how-it-works", "/faq", "/trust"];
const LOCALES = ["en", "ar"];
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1280, height: 800 },
];
const CLS_BUDGET = 0.1;

let ipSeq = 0;

// Runs before any page script on every navigation. Totals shifts without recent input and keeps
// the biggest shifting nodes, so a failure names what moved.
async function observe(page) {
  await page.addInitScript(() => {
    window.__cls = 0;
    window.__lcp = 0;
    window.__shifts = [];
    window.__clsSupported = (PerformanceObserver.supportedEntryTypes || []).includes("layout-shift");
    if (!window.__clsSupported) return;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__cls += e.value;
        const nodes = (e.sources || []).map((src) => {
          const n = src.node;
          if (!n || !n.tagName) return "?";
          return n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (typeof n.className === "string" && n.className ? "." + n.className.trim().split(/\s+/)[0] : "");
        });
        window.__shifts.push(`${e.value.toFixed(4)} ${nodes.join(",")}`);
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
}

// Scroll to the bottom in steps (lazy content loads), then back to the top.
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.max(200, Math.round(window.innerHeight * 0.8));
    const doc = document.scrollingElement;
    const max = 60; // cap the steps on very long pages
    for (let y = 0, i = 0; y < doc.scrollHeight && i < max; y += step, i += 1) {
      window.scrollTo({ top: y, behavior: "instant" });
      await wait(80);
    }
    window.scrollTo({ top: doc.scrollHeight, behavior: "instant" });
    await wait(150);
    for (let y = doc.scrollHeight, i = 0; y > 0 && i < max; y -= step * 2, i += 1) {
      window.scrollTo({ top: y, behavior: "instant" });
      await wait(40);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });
}

for (const locale of LOCALES) {
  for (const path of PAGES) {
    test(`CLS under ${CLS_BUDGET} on ${path} (${locale}, 360 and 1280)`, async ({ browser, baseURL }) => {
      const problems = [];
      for (const size of VIEWPORTS) {
        // A fresh context per viewport: a cold cache, so font and image shifts are not hidden.
        ipSeq += 1;
        const context = await browser.newContext({ viewport: size, reducedMotion: "reduce", extraHTTPHeaders: { "X-Real-IP": `10.86.0.${ipSeq}` } });
        try {
          await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
          const page = await context.newPage();
          await observe(page);
          const response = await page.goto(baseURL + path, { waitUntil: "load" });
          expect(response?.ok(), `${path} loads`).toBe(true);
          await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
          await scrollThrough(page);
          await page.waitForTimeout(1500);
          const { cls, lcp, shifts, supported } = await page.evaluate(() => ({ cls: window.__cls, lcp: window.__lcp, shifts: window.__shifts, supported: window.__clsSupported }));
          expect(supported, "layout-shift entries are supported by this browser").toBe(true);
          console.log(`perf ${path} [${locale} ${size.width}x${size.height}] CLS=${cls.toFixed(4)} LCP=${Math.round(lcp)}ms`);
          if (!(cls < CLS_BUDGET)) problems.push(`${path} [${locale} ${size.width}px] CLS ${cls.toFixed(4)} is not under ${CLS_BUDGET}; shifts: ${shifts.slice(0, 8).join(" | ")}`);
        } finally {
          await context.close();
        }
      }
      expect(problems, "layout shift budget").toEqual([]);
    });
  }
}
