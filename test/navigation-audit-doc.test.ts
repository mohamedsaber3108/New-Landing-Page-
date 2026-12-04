// LM-FE-08: docs/navigation-audit.md must keep its map in step with the real nav.
// It parses the markdown table rows and checks each row has the EN and AR label as table cells,
// so removing or renaming a nav item without updating the doc fails here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { siteCopy } from "@/lib/copy";
import { NAV_MENUS } from "@/components/nav-menu-data";

const doc = readFileSync(join(new URL("..", import.meta.url).pathname, "docs/navigation-audit.md"), "utf8");

// Every markdown table row becomes its list of trimmed cells (text between pipes).
const rows: string[][] = doc
  .split("\n")
  .filter((line) => line.trim().startsWith("|") && line.trim().endsWith("|"))
  .map((line) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim()));

const hasRow = (en: string, ar: string) => rows.some((cells) => cells.includes(en) && cells.includes(ar));

const TOP = ["individuals", "enterprises", "government", "explore", "ecosystem"] as const;
const MOBILE_ONLY = ["kidsParents", "about", "how"] as const;

describe("navigation-audit.md map", () => {
  it("has a table row for every top-level and mobile-only nav label, EN and AR", () => {
    for (const k of [...TOP, ...MOBILE_ONLY]) {
      const en = siteCopy.en.nav[k];
      const ar = siteCopy.ar.nav[k];
      expect(hasRow(en, ar), `row with "${en}" and "${ar}" (nav.${k})`).toBe(true);
    }
  });

  it("has a table row for every submenu item in NAV_MENUS, EN and AR", () => {
    for (const menu of NAV_MENUS) {
      for (const link of menu.links) {
        expect(hasRow(link.en.title, link.ar.title), `${menu.id}: "${link.en.title}" / "${link.ar.title}"`).toBe(true);
      }
    }
  });

  it("lists as many submenu rows as the nav data has items", () => {
    const total = NAV_MENUS.reduce((n, m) => n + m.links.length, 0);
    const found = NAV_MENUS.flatMap((m) => m.links).filter((l) => hasRow(l.en.title, l.ar.title)).length;
    expect(found).toBe(total);
  });
});
