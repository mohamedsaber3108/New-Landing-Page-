// LM-FE-13 / LM-TST-07: Lighthouse on "/", "/explore" and "/faq", mobile and desktop.
// Needs lighthouse and chrome-launcher (CI installs them with --no-save at pinned versions).
// Chrome: CHROME_PATH if set, else the Playwright chromium when playwright is installed,
// else whatever chrome-launcher finds.
// REPORT-ONLY when LIGHTHOUSE_REPORT_ONLY=1: prints a table and writes lighthouse-summary.json.
// Otherwise exits 1 when a performance score or CLS is outside the budget.
// Budget env: LIGHTHOUSE_MIN_PERFORMANCE (default 0.85), LIGHTHOUSE_MAX_CLS (default 0.1).
// shortcut: one run per page and preset (scores vary a few points); use the median of 3 before making it blocking.
import { existsSync, writeFileSync } from "node:fs";
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";

const base = process.env.LIGHTHOUSE_BASE_URL ?? "http://127.0.0.1:3000";
const reportOnly = process.env.LIGHTHOUSE_REPORT_ONLY === "1";
const minPerformance = Number(process.env.LIGHTHOUSE_MIN_PERFORMANCE ?? "0.85");
const maxCls = Number(process.env.LIGHTHOUSE_MAX_CLS ?? "0.1");
const pages = ["/", "/explore", "/faq"];

// Same values as Lighthouse's own desktop preset.
const DESKTOP = {
  extends: "lighthouse:default",
  settings: {
    formFactor: "desktop",
    screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
    throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 },
  },
};
const PRESETS = [
  { name: "mobile", config: undefined },
  { name: "desktop", config: DESKTOP },
];

async function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    const { chromium } = await import("playwright");
    return chromium.executablePath();
  } catch {
    return undefined;
  }
}

const rows = [];
let chrome;
try {
  const chromeBin = await chromePath();
  // chrome-launcher reports a missing binary as an unhandled spawn error, so check first.
  if (chromeBin && !existsSync(chromeBin)) throw new Error(`Chrome not found at ${chromeBin}`);
  chrome = await chromeLauncher.launch({
    chromePath: chromeBin,
    chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
  });
  for (const path of pages) {
    for (const preset of PRESETS) {
      const row = { path, preset: preset.name };
      try {
        const result = await lighthouse(base + path, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance"] }, preset.config);
        const { lhr } = result;
        row.performance = lhr.categories.performance.score;
        row.cls = lhr.audits["cumulative-layout-shift"].numericValue;
        row.lcpMs = Math.round(lhr.audits["largest-contentful-paint"].numericValue);
        row.tbtMs = Math.round(lhr.audits["total-blocking-time"].numericValue);
      } catch (error) {
        row.error = error instanceof Error ? error.message : String(error);
      }
      rows.push(row);
    }
  }
} catch (error) {
  // Chrome could not start: record it as one row so report-only mode still exits 0.
  rows.push({ path: "*", preset: "*", error: error instanceof Error ? error.message : String(error) });
} finally {
  if (chrome) await chrome.kill();
}

const fmt = (v, d) => (typeof v === "number" ? v.toFixed(d) : "n/a");
console.log("page".padEnd(12) + "preset".padEnd(9) + "perf".padEnd(7) + "CLS".padEnd(8) + "LCP ms".padEnd(9) + "TBT ms");
for (const r of rows) {
  console.log(r.path.padEnd(12) + r.preset.padEnd(9) + fmt(r.performance, 2).padEnd(7) + fmt(r.cls, 3).padEnd(8) + String(r.lcpMs ?? "n/a").padEnd(9) + String(r.tbtMs ?? "n/a") + (r.error ? `  ERROR ${r.error}` : ""));
}

const failures = [];
for (const r of rows) {
  if (r.error) failures.push(`${r.path} [${r.preset}] could not be measured: ${r.error}`);
  else {
    if (r.performance < minPerformance) failures.push(`${r.path} [${r.preset}] performance ${r.performance} is under ${minPerformance}`);
    if (!(r.cls < maxCls)) failures.push(`${r.path} [${r.preset}] CLS ${r.cls} is not under ${maxCls}`);
  }
}
writeFileSync("lighthouse-summary.json", JSON.stringify({ budget: { performance: minPerformance, cls: maxCls }, reportOnly, rows, failures }, null, 2));
for (const f of failures) console.log(`${reportOnly ? "REPORT" : "FAIL"} ${f}`);
console.log(`lighthouse: ${failures.length} budget miss(es)${reportOnly ? " (report-only)" : ""}`);
process.exit(failures.length > 0 && !reportOnly ? 1 : 0);
