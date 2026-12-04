// LM-FE-07: the print block hides chrome and decoration, keeps external URLs, and keeps cards whole.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globals = readFileSync("app/globals.css", "utf8");
const backgrounds = readFileSync("app/backgrounds.css", "utf8");
const block = globals.slice(globals.indexOf("/* LM-FE-07 print */"));

describe("print block (LM-FE-07)", () => {
  it("exists", () => {
    expect(globals).toContain("/* LM-FE-07 print */");
    expect(block).toContain("@media print");
  });
  it("hides the header nav, intro, cookie banner and floating buttons", () => {
    for (const sel of [".desktop-nav", ".mobile-nav", ".intro-skip", ".cookie-banner", ".ai-connector"]) expect(block).toContain(sel);
    expect(block).toContain("display: none !important;");
  });
  it("removes decorative backgrounds", () => {
    expect(block).toContain("background-image: none !important;");
    expect(block).toContain(".site-footer::after");
    expect(backgrounds).toMatch(/@media print \{[\s\S]*background-image: none;/);
  });
  it("prints the address of external links", () => {
    expect(block).toContain('a[href^="http"]::after');
    expect(block).toContain("attr(href)");
  });
  it("keeps cards whole", () => {
    expect(block).toMatch(/\.legal-card[\s\S]*break-inside: avoid;/);
  });
});
