// P7.1 / P7.2 / P7.3: help on every screen in both languages, a 5-step tour, help only inside the admin area.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { helpCopy } from "@/lib/admin/help-copy";
import { SECTION_SLUG, type AdminSection } from "@/lib/admin/nav";
import { paletteCopy } from "@/lib/admin/palette-copy";
import { shellCopy } from "@/lib/admin/shell-copy";

const sections = Object.keys(SECTION_SLUG) as AdminSection[];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "admin") walk(p, out); } else if (/\.(tsx?|mdx?)$/.test(p)) out.push(p);
  }
  return out;
}

describe("help (P7)", () => {
  it("every screen has help points and a main action, in English and Arabic", () => {
    for (const l of ["en", "ar"] as const) {
      for (const s of sections) {
        expect(helpCopy[l].points[s].length, `${l} ${s}`).toBeGreaterThan(0);
        expect(shellCopy[l].mainAction[s], `${l} ${s}`).toBeTruthy();
      }
    }
  });
  it("Arabic help has no Latin words except usamif.com and https", () => {
    for (const s of sections) for (const p of helpCopy.ar.points[s]) expect(p.replace(/usamif\.com|https/g, ""), s).not.toMatch(/[A-Za-z]{2,}/);
  });
  it("the first-sign-in tour has 5 steps in both languages", () => {
    expect(paletteCopy.en.steps).toHaveLength(5);
    expect(paletteCopy.ar.steps).toHaveLength(5);
  });
  it("help text is only used inside the admin area (no public page imports it)", () => {
    const files = [...walk("app"), ...walk("components")].filter((f) => !f.includes("/admin/") && !f.includes("admin-"));
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/help-copy|palette-copy/);
  });
  it("the shell puts the help button and the main action in every page header", () => {
    const src = readFileSync("components/admin/admin-app.tsx", "utf8");
    expect(src).toContain("<AdminHelp section={activeSection}");
    expect(src).toContain("<MainAction label={sc.mainAction[activeSection]}");
  });
});
