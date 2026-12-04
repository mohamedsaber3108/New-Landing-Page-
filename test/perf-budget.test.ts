// @vitest-environment node
// LM-FE-13 / LM-TST-07: the performance gate stays wired in CI.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");

/** Text of one top-level job: from "  <id>:" to the next job or the end. */
function job(id: string): string {
  const start = ci.indexOf(`\n  ${id}:\n`);
  expect(start, `job ${id} exists`).toBeGreaterThan(-1);
  const rest = ci.slice(start + 1);
  const next = rest.slice(1).search(/\n  [A-Za-z0-9_-]+:\n/);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

describe("performance gate wiring", () => {
  it("has a report-only lighthouse job with pinned tools", () => {
    const block = job("lighthouse");
    expect(block).toContain("name: lighthouse (report-only)");
    expect(block).toMatch(/LIGHTHOUSE_REPORT_ONLY: "1"/);
    expect(block).toContain("--no-save");
    expect(block).toMatch(/lighthouse@\d+\.\d+\.\d+/);
    expect(block).toMatch(/chrome-launcher@\d+\.\d+\.\d+/);
    expect(block).toMatch(/actions\/upload-artifact@v\d+\.\d+\.\d+/);
    expect(block).toContain("if: always()");
    expect(block).toContain("lighthouse-summary.json");
    expect(block).toContain("continue-on-error: true");
    expect(block).toContain("node scripts/lighthouse-ci.mjs");
    expect(existsSync(join(root, "scripts/lighthouse-ci.mjs")), "lighthouse script exists").toBe(true);
  });

  it("does not add lighthouse to package.json", () => {
    const pkg = readFileSync(join(root, "package.json"), "utf8");
    expect(pkg).not.toMatch(/lighthouse|chrome-launcher/);
  });

  it("keeps the layout-shift spec blocking at 0.1 on the main pages in both locales", () => {
    const spec = readFileSync(join(root, "e2e/perf-budget.spec.mjs"), "utf8");
    expect(spec).toMatch(/CLS_BUDGET = 0\.1/);
    expect(spec).toContain("cls < CLS_BUDGET");
    for (const p of ["/for-individuals", "/for-enterprises", "/government", "/explore", "/how-it-works", "/faq", "/trust"]) {
      expect(spec).toContain(`"${p}"`);
    }
    expect(spec).toMatch(/LOCALES = \[\s*"en",\s*"ar"\s*\]/);
    expect(spec).toContain("browser.newContext");
    expect(spec).toContain("hadRecentInput");
    expect(job("e2e")).toContain("playwright test --config e2e/playwright.config.mjs");
  });
});
