// @vitest-environment node
// LM-FE-23 / LM-TST-16: the no-JS check and the link checker stay wired in the e2e suite.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("no-JS page check wiring", () => {
  const file = "e2e/no-js.spec.mjs";

  it("exists and is picked up by the e2e config", () => {
    expect(existsSync(join(root, file)), "no-js spec exists").toBe(true);
    expect(read("e2e/playwright.config.mjs")).toMatch(/testMatch: \/\.\*\\\.spec\\\.mjs\$\//);
  });

  it("runs with JavaScript off, in English and Arabic, on the main pages", () => {
    const spec = read(file);
    expect(spec).toContain("javaScriptEnabled: false");
    expect(spec).toContain("browser.newContext");
    expect(spec).toMatch(/LOCALES = \[\s*"en",\s*"ar"\s*\]/);
    for (const p of ["/", "/for-individuals", "/for-enterprises", "/government", "/explore", "/how-it-works", "/faq", "/trust", "/about", "/contact"]) {
      expect(spec).toContain(`"${p}"`);
    }
  });

  it("checks title, one h1, main text, lang and dir, and canonical", () => {
    const spec = read(file);
    expect(spec).toContain("page.title()");
    expect(spec).toContain('locator("h1")');
    expect(spec).toContain("toHaveCount(1)");
    expect(spec).toMatch(/MIN_MAIN_CHARS = 200/);
    expect(spec).toContain('"lang"');
    expect(spec).toContain('"dir"');
    expect(spec).toContain('link[rel="canonical"]');
    expect(spec).toContain("SITE_ORIGIN");
  });

  it("checks the sitemap and robots.txt", () => {
    const spec = read(file);
    expect(spec).toContain("/sitemap.xml");
    expect(spec).toContain("<loc>");
    expect(spec).toContain("/robots.txt");
  });

  it("only lists paths that the sitemap source lists", () => {
    const site = read("lib/site.ts");
    const spec = read(file);
    const listed = /const PAGES = \[([^\]]*)\]/.exec(spec)?.[1] ?? "";
    const paths = [...listed.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(site, `${p} is in SITEMAP_PATHS`).toContain(`"${p}"`);
  });
});

describe("link checker wiring", () => {
  const file = "e2e/link-check.spec.mjs";

  it("exists and covers / and /about in English and Arabic, desktop and phone", () => {
    expect(existsSync(join(root, file)), "link-check spec exists").toBe(true);
    const spec = read(file);
    expect(spec).toMatch(/LOCALES = \[\s*"en",\s*"ar"\s*\]/);
    expect(spec).toMatch(/PAGES = \[\s*"\/",\s*"\/about"\s*\]/);
    expect(spec).toContain("width: 1280");
    expect(spec).toContain("width: 390");
    expect(spec).toContain("#mobile-nav");
    expect(spec).toContain(".site-footer");
    expect(spec).toContain(".site-header");
  });

  it("fetches internal links and only validates mailto, tel and external ones", () => {
    const spec = read(file);
    expect(spec).toContain("page.request.get");
    expect(spec).toContain("maxRedirects");
    expect(spec).toContain("noopener");
    expect(spec).toContain("mailto:");
    expect(spec).toContain("tel:");
    expect(spec).toContain("link-check");
  });
});
