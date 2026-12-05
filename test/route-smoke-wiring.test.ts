// @vitest-environment node
// LM-TST-08/09: the route smoke spec, the screenshots spec and the CI upload stay wired.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

const routeSlugs = (): string[] => {
  const src = read("data/products.ts");
  const block = /export const routes[^=]*=\s*\{([\s\S]*?)\n\};/.exec(src)?.[1] ?? "";
  return [...block.matchAll(/^ {2}(?:"([^"]+)"|([A-Za-z][\w-]*)):\s*\{/gm)].map((m) => m[1] ?? m[2]);
};

describe("route smoke spec wiring", () => {
  const file = "e2e/route-smoke.spec.mjs";

  it("exists", () => {
    expect(existsSync(join(root, file))).toBe(true);
  });

  it("has a selector entry for every route slug in data/products.ts", () => {
    const slugs = routeSlugs();
    expect(slugs.length).toBeGreaterThan(20);
    const spec = read(file);
    for (const slug of slugs) expect(spec, `${slug} has a SELECTORS entry`).toContain(`"${slug}": [`);
  });

  it("covers home, admin, both languages, status, h1 and the error shell", () => {
    const spec = read(file);
    expect(spec).toMatch(/LOCALES = \[\s*"en",\s*"ar"\s*\]/);
    expect(spec).toContain('path: "/"');
    expect(spec).toContain('path: "/admin"');
    expect(spec).toContain("toBe(200)");
    expect(spec).toContain("ERROR_TEXT");
    expect(spec).toContain('locator("h1")');
    expect(spec).toContain("browser.newContext");
    expect(spec).toContain("X-Real-IP");
  });
});

describe("screenshots spec wiring", () => {
  const file = "e2e/screenshots.spec.mjs";

  it("covers the five routes, both languages, both themes and both sizes", () => {
    expect(existsSync(join(root, file))).toBe(true);
    const spec = read(file);
    for (const p of ['"/"', '"/explore"', '"/contact"', '"/for-enterprises"', '"/admin"']) expect(spec).toContain(p);
    expect(spec).toMatch(/LOCALES = \[\s*"en",\s*"ar"\s*\]/);
    expect(spec).toMatch(/THEMES = \[\s*"light",\s*"dark"\s*\]/);
    expect(spec).toContain("width: 360");
    expect(spec).toContain("width: 1280");
    expect(spec).toContain('reducedMotion: "reduce"');
    expect(spec).toContain("test-results");
  });

  it("has no pixel assertion", () => {
    const spec = read(file);
    expect(spec).not.toContain("toHaveScreenshot");
    expect(spec).not.toContain("toMatchSnapshot");
    expect(spec).not.toContain("maxDiffPixels");
    expect(spec).not.toContain("pixelmatch");
  });
});

describe("CI uploads the screenshots", () => {
  it("the e2e job uploads test-results/screenshots with upload-artifact, always, ignoring a missing folder", () => {
    const ci = read(".github/workflows/ci.yml");
    const e2e = ci.slice(ci.indexOf("\n  e2e:"), ci.indexOf("\n  axe:"));
    expect(e2e).toContain("actions/upload-artifact@v4.6.2");
    expect(e2e).toContain("path: test-results/screenshots");
    expect(e2e).toContain("if: always()");
    expect(e2e).toContain("if-no-files-found: ignore");
  });

  it("test-results is not committed", () => {
    expect(read(".gitignore")).toMatch(/^test-results\/$/m); // any depth, also e2e/test-results
  });
});
