// LND-FE-03: scroll reveal with the shared kit motion tokens.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";

describe("scroll reveal (LND-FE-03)", () => {
  const kit = "/home/ec2-user/projects/usam-ops-status/outputs/_shared/kit/motion-tokens.css";
  const kitPresent = existsSync(kit);

  // Runs on the build box, where the shared kit lives; CI has no kit folder.
  it.runIf(kitPresent)("motion tokens are an exact copy of the shared kit file", () => {
    expect(readFileSync("app/motion-tokens.css", "utf8")).toBe(readFileSync(kit, "utf8"));
  });

  it("motion tokens copy has the kit values and the reduced-motion block", () => {
    const copy = readFileSync("app/motion-tokens.css", "utf8");
    expect(copy).toContain("@media (prefers-reduced-motion: reduce)");
    expect(copy).toContain("--usam-motion-duration-page-fade: 250ms;");
    expect(copy).toContain("--usam-motion-distance-rise: 8px;");
    expect(copy).toContain("--usam-motion-easing-standard: cubic-bezier(0.22, 1, 0.36, 1);");
  });

  it("CSS uses the tokens and shows everything under reduced motion and print", () => {
    const css = readFileSync("components/scroll-reveal.css", "utf8");
    expect(css).toContain("var(--usam-motion-duration-page-fade)");
    expect(css).toContain("var(--usam-motion-distance-rise)");
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\[data-reveal\] \{ opacity: 1 !important/);
    expect(css).toMatch(/@media print \{\s*\[data-reveal\] \{ opacity: 1 !important/);
  });

  it.each(["en", "ar"] as const)("server HTML hides nothing (works without JS) (%s)", (locale) => {
    const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }));
    expect(html).not.toContain("data-reveal");
  });
});
