// LM-FE-05: section backgrounds are CSS only, reduced motion stops the hero drift, contrast holds.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/backgrounds.css", "utf8");
const globals = readFileSync("app/globals.css", "utf8");
const layout = readFileSync("app/layout.tsx", "utf8");
const doc = readFileSync("docs/backgrounds.md", "utf8");
const motionDoc = readFileSync("docs/motion.md", "utf8");

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Body of a top-level rule that starts at the beginning of a line.
// All top-level rules for a selector, joined (a selector may have more than one rule).
const rule = (sel: string) => [...css.matchAll(new RegExp("(?:^|\\n)" + esc(sel) + "\\s*\\{([^}]*)\\}", "g"))].map((m) => m[1]).join("\n");

const sections = [".hero-reframe", ".platform-chapter", ".packages-section", ".finish-section", ".site-footer"];

describe("section backgrounds (LM-FE-05)", () => {
  it("is loaded by the marketing site component, after the layout's motion-ui.css (layout CSS comes first in the page)", () => {
    const site = readFileSync("components/usam-site.tsx", "utf8");
    expect(site).toContain('import "../app/backgrounds.css";');
    expect(layout).toContain('import "./motion-ui.css";');
    // Not in the root layout any more: /docs and /admin must not download it (C20).
    expect(layout).not.toContain("backgrounds.css");
  });
  it.each(sections)("%s has a gradient and a pattern", (sel) => {
    const body = rule(sel);
    expect(body).toContain("radial-gradient(");
    if (sel !== ".hero-reframe") expect(body).toContain("--bg-svg: url(\"data:image/svg+xml,");
    else expect(body).toContain("--bg-svg: url(\"data:image/svg+xml,");
    expect(css).toContain(sel + "::after");
  });
  it("the pattern layer sits behind content and ignores the pointer", () => {
    const at = css.indexOf("content: \"\";");
    const layer = css.slice(at, css.indexOf("}", at));
    for (const part of ["position: absolute;", "inset: 0;", "z-index: -1;", "pointer-events: none;", "mask-image: var(--bg-svg), var(--bg-fade);"]) {
      expect(layer).toContain(part);
    }
  });
  it("sets no size, margin or padding", () => {
    expect(css).not.toMatch(/(^|[\s;{])(margin|padding|width|height|min-height|top|bottom)\s*:/);
  });
  it("uses only variables from globals.css for colour", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\brgba?\(/);
    for (const v of ["--accent", "--accent-2"]) expect(globals).toContain(v + ":");
  });
  it("has no raster, canvas or WebGL and every inline SVG is under 4 KB", () => {
    expect(css).not.toMatch(/\.(png|jpe?g|gif|webp|avif|bmp)\b|image\/(png|jpe?g|gif|webp|avif)|canvas|webgl/i);
    const urls = css.match(/url\("[^"]*"\)/g) ?? [];
    expect(urls.length).toBe(5);
    for (const u of urls) {
      expect(u.startsWith('url("data:image/svg+xml,')).toBe(true);
      expect(Buffer.byteLength(u)).toBeLessThan(4096);
    }
    expect(existsSync("public/backgrounds")).toBe(false);
  });
});

describe("hero motion (LM-FE-05)", () => {
  it("animates only inside prefers-reduced-motion: no-preference, 20 s or slower", () => {
    const block = css.match(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(block).toMatch(/animation: usam-hero-wash \d+s/);
    expect(Number(css.match(/usam-hero-wash (\d+)s/)![1])).toBeGreaterThanOrEqual(20);
    const outside = css.replace(block, "");
    expect(outside).not.toMatch(/animation:\s*(?!none)\S/);
  });
  it("reduced motion stops the hero animation", () => {
    const reduce = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduce).toContain("animation: none;");
  });
  it("moves only background-position", () => {
    const frames = css.slice(css.indexOf("@keyframes usam-hero-wash"), css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(frames).toContain("background-position");
    expect(frames).not.toMatch(/transform|width|height|margin|top|left/);
  });
});

describe("contrast (LM-FE-05)", () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const mix = (base: number[], top: number[], a: number) => base.map((b, i) => b * (1 - a) + top[i] * a);
  const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const root = (v: string) => rgb(globals.match(new RegExp("--" + v + ":(#[0-9a-f]{6})", "i"))![1]);
  const dark = (v: string) => rgb(globals.match(new RegExp("\\.theme-dark\\{[^}]*--" + v + ":(#[0-9a-f]{6})", "i"))![1]);

  it.each([
    ["light", root],
    ["dark", dark],
  ] as const)("text keeps 4.5:1 on the worst stacked tint (%s)", (_name, pick) => {
    const bg = mix(mix(pick("surface"), pick("accent"), 0.08), root("accent-2"), 0.04);
    for (const text of ["ink", "ink-soft", "accent"]) expect(ratio(pick(text), bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("docs (LM-FE-05)", () => {
  it("backgrounds.md lists every section and the worst pair", () => {
    for (const word of ["Hero", "Products", "Packages", "Contact", "Footer", "4.66:1", "Right to left"]) expect(doc).toContain(word);
  });
  it("motion.md describes the hero motion", () => {
    expect(motionDoc).toContain("usam-hero-wash");
    expect(motionDoc).toContain("32 seconds");
  });
});
