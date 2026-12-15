// LM-FE-14: state animations are decorative, reduced-motion safe, lazy, and need no new dependency.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SuccessMark } from "@/components/anim/success-mark";
import { EmptyStateArt } from "@/components/anim/empty-state-art";

const css = readFileSync("app/anim.css", "utf8");
const read = (p: string) => readFileSync(p, "utf8");

describe("state animation components (LM-FE-14)", () => {
  for (const [name, Comp] of [["SuccessMark", SuccessMark], ["EmptyStateArt", EmptyStateArt]] as const) {
    it(`${name} is an aria-hidden svg with no text and no role`, () => {
      const html = renderToStaticMarkup(createElement(Comp, {}));
      expect(html).toMatch(/^<svg /);
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toContain("role=");
      expect(html).not.toContain("<title");
      expect(html.replace(/<[^>]*>/g, "")).toBe("");
    });
    it(`${name} takes a size`, () => {
      const html = renderToStaticMarkup(createElement(Comp, { size: 40 }));
      expect(html).toContain('width="40"');
      expect(html).toContain('height="40"');
    });
  }
});

describe("state animation CSS (LM-FE-14)", () => {
  it("turns the animation off under prefers-reduced-motion: reduce", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.state-anim \* \{ animation: none; \}/);
  });
  it("animates only inside no-preference, with kit tokens, once", () => {
    const block = css.match(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(block).toContain("animation:");
    expect(block).toContain("var(--usam-motion-duration-chart-draw)");
    expect(block).toContain("var(--usam-motion-easing-standard)");
    expect(block).not.toContain("infinite");
    expect(css.replace(block, "")).not.toMatch(/animation:\s*usam/);
  });
  it("uses theme variables, no hard-coded colours, and reserves the box", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    for (const v of ["--accent", "--line", "--ink-soft"]) expect(css).toContain(`var(${v})`);
    expect(css).toMatch(/\.state-art \{[^}]*width: var\(--state-art-size, 64px\);[^}]*height: var\(--state-art-size, 64px\);/);
  });
  it("is loaded by the layout", () => {
    expect(read("app/layout.tsx")).toContain('import "./anim.css";');
  });
});

describe("wiring (LM-FE-14)", () => {
  const cases: [string, string, string][] = [
    ["components/contact-lead-form.tsx", "success-mark", "SuccessMark"],
    ["components/enquiry-form.tsx", "success-mark", "SuccessMark"],
    ["components/explore-search.tsx", "empty-state-art", "EmptyStateArt"],
  ];
  it.each(cases)("%s loads %s lazily", (file, mod, name) => {
    const src = read(file);
    expect(src).toMatch(new RegExp(`const ${name} = lazy(<[^>]*>>)?\\(\\(\\) =>\\s*import\\("\\./anim/${mod}"\\)`));
    expect(src, "a failed chunk renders nothing").toMatch(/\.catch\(\(\) => \(\{ default: \(\) => null \}\)\)/);
    expect(src).not.toMatch(/^import .*anim\//m);
    expect(src).toContain("<Suspense fallback={null}>");
    expect(src).toContain('<span className="state-art" aria-hidden="true">');
  });
  it("keeps the live regions and texts", () => {
    expect(read("components/contact-lead-form.tsx")).toContain('role="status" aria-live="polite"');
    expect(read("components/enquiry-form.tsx")).toContain('role="status" aria-live="polite"');
    expect(read("components/explore-search.tsx")).toContain('<p className="explore-status" role="status">{L.empty}</p>');
  });
  it("adds no lottie package", () => {
    expect(read("package.json")).not.toMatch(/lottie/i);
  });
});
