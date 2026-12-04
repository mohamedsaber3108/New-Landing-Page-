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

test.use({ reducedMotion: "reduce" });

let ipSeq = 0;
test.beforeEach(async ({ context }) => {
  ipSeq += 1;
  await context.setExtraHTTPHeaders({ "X-Real-IP": `10.86.0.${ipSeq}` });
});

// Runs before any page script on every navigation. Totals shifts without recent input.
async function observe(page) {
  await page.addInitScript(() => {
    window.__cls = 0;
    window.__lcp = 0;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}
  });
}

// Scroll to the bottom in steps (lazy content loads), then back to the top.
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.max(200, Math.round(window.innerHeight * 0.8));
    const doc = document.scrollingElement;
    for (let y = 0; y < doc.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await wait(80);
    }
    window.scrollTo(0, doc.scrollHeight);
    await wait(150);
    for (let y = doc.scrollHeight; y > 0; y -= step * 2) {
      window.scrollTo(0, y);
      await wait(40);
    }
    window.scrollTo(0, 0);
  });
}

for (const locale of LOCALES) {
  for (const path of PAGES) {
    test(`CLS under ${CLS_BUDGET} on ${path} (${locale}, 360 and 1280)`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
      await observe(page);
      const problems = [];
      for (const size of VIEWPORTS) {
        await page.setViewportSize(size);
        await page.goto(path, { waitUntil: "load" });
        await scrollThrough(page);
        await page.waitForTimeout(1500);
        const { cls, lcp } = await page.evaluate(() => ({ cls: window.__cls, lcp: window.__lcp }));
        console.log(`perf ${path} [${locale} ${size.width}x${size.height}] CLS=${cls.toFixed(4)} LCP=${Math.round(lcp)}ms`);
        if (!(cls < CLS_BUDGET)) problems.push(`${path} [${locale} ${size.width}px] CLS ${cls.toFixed(4)} is not under ${CLS_BUDGET}`);
      }
      expect(problems, "layout shift budget").toEqual([]);
    });
  }
}
