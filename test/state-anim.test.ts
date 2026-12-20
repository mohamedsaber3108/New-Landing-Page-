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
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.state-anim \*\s*\{\s*animation:\s*none;?\s*\}/);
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
    expect(css).toMatch(/\.state-art\s*\{[^}]*width:\s*var\(--state-art-size,\s*64px\);[^}]*height:\s*var\(--state-art-size,\s*64px\);/);
  });
  it("is loaded by the marketing site component, not by the root layout (C20)", () => {
    expect(read("components/usam-site.tsx")).toContain('import "../app/anim.css";');
    expect(read("app/layout.tsx")).not.toContain("anim.css");
  });
});

describe("rendered behaviour (LM-FE-14)", () => {
  it("EmptyStateArt draws a lens, a dash and a handle, with the empty modifier class", () => {
    const html = renderToStaticMarkup(createElement(EmptyStateArt, {}));
    expect(html).toContain("state-anim state-anim-empty");
    for (const part of ["sa-lens", "sa-dash", "sa-handle"]) expect(html).toContain(part);
  });
  it("SuccessMark uses the state-anim class and its own modifier", () => {
    const html = renderToStaticMarkup(createElement(SuccessMark, {}));
    expect(html).toContain("state-anim");
    expect(html).not.toContain("state-anim-empty");
  });
  it("defaults to 64 and keeps the viewBox when resized", () => {
    for (const Comp of [SuccessMark, EmptyStateArt]) {
      const dflt = renderToStaticMarkup(createElement(Comp, {}));
      const big = renderToStaticMarkup(createElement(Comp, { size: 96 }));
      expect(dflt).toContain('width="64"');
      expect(big).toContain('width="96"');
      expect(big.match(/viewBox="[^"]*"/)?.[0]).toBe(dflt.match(/viewBox="[^"]*"/)?.[0]);
    }
  });
  it("the forms render no success art or status region before submit", async () => {
    const { ContactLeadForm } = await import("@/components/contact-lead-form");
    const { EnquiryForm } = await import("@/components/enquiry-form");
    for (const locale of ["en", "ar"] as const) {
      const htmls = [
        renderToStaticMarkup(createElement(ContactLeadForm, { locale })),
        renderToStaticMarkup(createElement(EnquiryForm, { locale, variant: "enterprise" })),
      ];
      for (const html of htmls) {
        expect(html).toContain("<form");
        expect(html).not.toContain("state-art");
        expect(html).not.toContain("lead-form-success");
      }
    }
  });
});

describe("wiring (LM-FE-14): lazy chunks that SSR cannot reach (state is client-only)", () => {
  const cases: [string, string, string][] = [
    ["components/contact-lead-form.tsx", "success-mark", "SuccessMark"],
    ["components/enquiry-form.tsx", "success-mark", "SuccessMark"],
    ["components/explore-search.tsx", "empty-state-art", "EmptyStateArt"],
  ];
  it.each(cases)("%s loads %s lazily, tolerates a failed chunk, and hides the art", (file, mod, name) => {
    const src = read(file).replace(/\s+/g, " ");
    expect(src).toMatch(new RegExp(`const ${name} = lazy\\b[^;]*import\\("\\./anim/${mod}"\\)`));
    expect(src).toMatch(/\.catch\(\(\) => \(\{ default: \(\) => null \}\)\)/);
    expect(src).not.toMatch(new RegExp(`^import [^;]*anim/${mod}`, "m"));
    expect(src).toMatch(/<span className="state-art" aria-hidden="true"> ?<Suspense fallback=\{null\}>/);
  });
  it("keeps the live regions", () => {
    for (const f of ["components/contact-lead-form.tsx", "components/enquiry-form.tsx"]) {
      expect(read(f).replace(/\s+/g, " ")).toMatch(/role="status" aria-live="polite"/);
    }
    expect(read("components/explore-search.tsx")).toMatch(/className="explore-status" role="status"/);
  });
  it("adds no lottie package", () => {
    expect(read("package.json")).not.toMatch(/lottie/i);
  });
});
