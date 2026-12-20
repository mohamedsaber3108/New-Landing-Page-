// Docs corner radius: every box is 18px (the design system), round buttons keep 50% or 999px,
// and only tiny marks (inline code chips, search highlights) stay small.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("components/docs/docs.css", "utf8");

describe("docs corner radius", () => {
  it("the three radius tokens are all 18px", () => {
    for (const t of ["--docs-r6", "--docs-r8", "--docs-r12"]) expect(css, t).toContain(`${t}:18px;`);
  });

  it("no box uses a raw radius except round buttons and tiny marks", () => {
    const radii = [...css.matchAll(/border-radius:([^;}]+)/g)].map((m) => m[1].trim());
    const allowed = new Set(["var(--docs-r6)", "var(--docs-r8)", "var(--docs-r12)", "var(--docs-rmark)", "50%", "999px", "3px"]);
    for (const r of radii) expect(allowed.has(r), `unexpected radius ${r}`).toBe(true);
    // The tiny marks are exactly: the inline code chip (token) and the search highlight (3px).
    expect(css).toMatch(/\.docs-article code\{[^}]*border-radius:var\(--docs-rmark\)/);
    expect(css).toMatch(/\.docs-result mark\{[^}]*border-radius:3px/);
    expect(css).toContain("--docs-rmark:6px;");
  });
});
