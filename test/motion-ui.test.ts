// LM-FE-03 / LM-FE-22: motion tokens, reduced motion, header fallback, glow rules.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GLOW_SELECTOR, glowAllowed, isScrolled, setGlowVars } from "@/lib/motion-effects";

const css = readFileSync("app/motion-ui.css", "utf8");
const tokens = readFileSync("app/motion-tokens.css", "utf8");

describe("motion tokens (LM-FE-03)", () => {
  it("kit tokens have the agreed values", () => {
    expect(tokens).toContain("--usam-motion-duration-hover: 160ms;");
    expect(tokens).toContain("--usam-motion-duration-dialog: 200ms;");
    expect(tokens).toContain("--usam-motion-duration-page-fade: 250ms;");
    expect(tokens).toContain("--usam-motion-easing-standard: cubic-bezier(0.22, 1, 0.36, 1);");
    expect(tokens).toContain("--usam-motion-easing-drawer: cubic-bezier(0.32, 0.72, 0, 1);");
  });
  it("adds only the panel token, 250ms, and zeroes it under reduced motion", () => {
    expect(css).toContain("--usam-motion-duration-panel: 250ms;");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*:root \{ --usam-motion-duration-panel: 0\.01ms; \}/);
  });
  it("uses the tokens for hover, dialog and panel motion", () => {
    expect(css).toContain("var(--usam-motion-duration-hover)");
    expect(css).toContain("var(--usam-motion-duration-dialog)");
    expect(css).toContain("var(--usam-motion-duration-panel)");
    expect(css).toContain("var(--usam-motion-easing-drawer)");
  });
  it("moves no layout property", () => {
    const transitions = css.match(/transition:[^;]*;/g) ?? [];
    for (const t of transitions) expect(t).not.toMatch(/\b(width|height|margin|padding|top|left|right)\b/);
  });
  it("has a reduced-motion block that disables glow, hover lift and dialog animation", () => {
    const block = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(block).toContain(".package-card::before { display: none; }");
    expect(block).toContain(".package-card:hover { transform: none; }");
    expect(block).toContain("animation: none;");
  });
});

describe("header (LM-FE-22)", () => {
  it("is 72px on desktop and falls back to solid without backdrop-filter", () => {
    expect(css).toMatch(/min-width: 721px\) \{\s*\.site-header \{ height: 72px; \}/);
    const base = css.slice(css.indexOf(".usam-app .site-header {"), css.indexOf("@supports"));
    expect(base).toContain("background: var(--surface);");
    expect(base).toContain("backdrop-filter: none;");
    const supports = css.slice(css.indexOf("@supports"));
    expect(supports).toContain("backdrop-filter: blur(16px)");
    expect(supports).toContain("html[data-scrolled=\"true\"]");
  });
  it("scroll threshold", () => {
    expect(isScrolled(0)).toBe(false);
    expect(isScrolled(9)).toBe(true);
  });
});

describe("package card glow (LM-FE-22)", () => {
  const mm = (reduce: boolean, coarse: boolean) => (q: string) => ({
    matches: q.includes("reduce") ? reduce : q.includes("coarse") ? coarse : false,
  });
  it("is skipped for reduced motion and coarse pointers", () => {
    expect(glowAllowed(mm(false, false))).toBe(true);
    expect(glowAllowed(mm(true, false))).toBe(false);
    expect(glowAllowed(mm(false, true))).toBe(false);
  });
  it("sets only CSS variables", () => {
    const calls: [string, string][] = [];
    const card = {
      getBoundingClientRect: () => ({ left: 100, top: 50 }),
      style: { setProperty: (n: string, v: string) => void calls.push([n, v]) },
    };
    setGlowVars(card, 130, 90);
    expect(calls).toEqual([["--glow-x", "30px"], ["--glow-y", "40px"]]);
    expect(GLOW_SELECTOR).toBe(".package-card");
  });
  it("the glow CSS is limited to fine pointers without reduced motion and ignores the pointer", () => {
    expect(css).toContain("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    expect(css).toContain("pointer-events: none;");
  });
  it("the component writes no inline style or class itself", () => {
    const src = readFileSync("components/motion-effects.tsx", "utf8");
    expect(src).not.toMatch(/\.style\b|classList|className/);
  });
});

describe("motion doc", () => {
  it("lists the tokens and the pages", () => {
    expect(existsSync("docs/motion.md")).toBe(true);
    const doc = readFileSync("docs/motion.md", "utf8");
    for (const word of ["160ms", "200ms", "250ms", "Home", "About", "Contact", "Explore", "Legal", "Admin"]) expect(doc).toContain(word);
  });
});
