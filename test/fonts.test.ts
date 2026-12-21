// LM-FE-06 / LM-SEC-18: Arabic fonts are self-hosted, swap, Arabic subset
// only, licensed OFL, and no CSS asks a third-party font host.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const css = readFileSync(path.join(root, "app/fonts.css"), "utf8");

describe("self-hosted Arabic fonts", () => {
  const faces = [...css.matchAll(/@font-face\{([^}]*)\}/g)].map((m) => m[1]);

  it("three faces, each swap, Arabic unicode-range, a local woff2 that exists and is a real woff2", () => {
    expect(faces).toHaveLength(3);
    for (const f of faces) {
      expect(f).toContain("font-display:swap");
      expect(f).toMatch(/unicode-range:U\+0600-06FF/);
      const url = /url\((\/fonts\/[^)]+\.woff2)\)/.exec(f)![1];
      const file = path.join(root, "public", url);
      const head = readFileSync(file).subarray(0, 4).toString("latin1");
      expect(head, url).toBe("wOF2");
      expect(statSync(file).size).toBeLessThan(80_000);
    }
  });

  it("the OFL licence ships with the files", () => {
    expect(readFileSync(path.join(root, "public/fonts/OFL.txt"), "utf8")).toContain("SIL Open Font License, Version 1.1");
  });

  it("the layout loads fonts.css and Arabic pages use the font variables", () => {
    expect(readFileSync(path.join(root, "app/layout.tsx"), "utf8")).toContain("import \"./fonts.css\";");
    expect(readFileSync(path.join(root, "app/globals.css"), "utf8")).toContain(".locale-ar{font-family:var(--usam-font-ar)}");
  });

  it("Arabic headings never get letter-spacing (it breaks joined letters)", () => {
    expect(css).toMatch(/\.locale-ar :is\(h1,h2,h3[^)]*\)[^{]*\{letter-spacing:0!important\}/);
  });

  it("no stylesheet requests a third-party font host", () => {
    const files = ["app", "components"].flatMap((d) => readdirSync(path.join(root, d), { recursive: true }).map((f) => path.join(root, d, String(f)))).filter((f) => f.endsWith(".css"));
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/fonts\.googleapis|fonts\.gstatic|use\.typekit|fonts\.bunny/);
  });
});

describe("root layout keeps only the CSS every page needs (C20)", () => {
  const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8");
  const site = readFileSync(path.join(root, "components/usam-site.tsx"), "utf8");
  it("marketing-only styles load from the marketing component, shared ones stay in the layout", () => {
    for (const f of ["scroll-reveal.css", "home-intro.css", "backgrounds.css", "anim.css", "product-facts.css", "site-footer.css"]) {
      expect(layout, f).not.toContain(f);
      expect(site, f).toContain(f);
    }
    for (const f of ["fonts.css", "globals.css", "research-landing.css", "usam-logo.css", "motion-tokens.css", "motion-ui.css"]) expect(layout, f).toContain(f);
  });
});
