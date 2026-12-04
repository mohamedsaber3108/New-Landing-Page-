// LM-SHR-06: the shared-list table in docs/consent-purposes.md names every
// consent purpose id in the code. Doc and code must not drift.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONSENT_PURPOSES } from "@/lib/legal/consent-purposes";

const ROOT = new URL("..", import.meta.url).pathname;
const doc = readFileSync(join(ROOT, "docs/consent-purposes.md"), "utf8");
const SHARED_IDS = ["necessary", "preferences", "analytics", "marketing", "communications"];

/** Rows of the "Landing purposes and the shared list" table: first cell is `id`. */
function tableRows(): string[][] {
  return doc
    .split("\n")
    .filter((l) => /^\| `[^`]+` \|/.test(l))
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
}

describe("consent purposes doc (LM-SHR-06)", () => {
  it("lists every code purpose id in the shared-list table", () => {
    const ids = tableRows().map((r) => r[0].replace(/`/g, ""));
    for (const p of CONSENT_PURPOSES) expect(ids, p.key).toContain(p.key);
  });

  it("gives each code purpose a shared id from the agreed list", () => {
    const rows = tableRows();
    for (const p of CONSENT_PURPOSES) {
      const row = rows.find((r) => r[0] === `\`${p.key}\``);
      expect(row, p.key).toBeDefined();
      const shared = row![row!.length - 1].replace(/`/g, "");
      expect(SHARED_IDS, p.key).toContain(shared);
    }
  });

  it("lists no purpose id that the code does not have", () => {
    const codeKeys = new Set(CONSENT_PURPOSES.map((p) => p.key));
    const extra = tableRows()
      .map((r) => r[0].replace(/`/g, ""))
      .filter((id) => !codeKeys.has(id) && !SHARED_IDS.includes(id));
    expect(extra).toEqual([]);
  });
});
