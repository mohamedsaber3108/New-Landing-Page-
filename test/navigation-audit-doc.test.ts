// LM-FE-08: docs/navigation-audit.md exists and names every top-level nav label (EN and AR), so it goes stale loudly.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { siteCopy } from "@/lib/copy";

const doc = readFileSync(join(new URL("..", import.meta.url).pathname, "docs/navigation-audit.md"), "utf8");
const KEYS = ["individuals", "enterprises", "government", "explore", "ecosystem", "kidsParents", "about", "how"] as const;

it("navigation-audit.md lists every top-level nav label in English and Arabic", () => {
  for (const lang of ["en", "ar"] as const) for (const k of KEYS) expect(doc, `${lang}.nav.${k}`).toContain(siteCopy[lang].nav[k]);
});
