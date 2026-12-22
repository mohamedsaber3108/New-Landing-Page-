// Public copy rules: no dates, no work notes, no "coming soon", no "not monitored".
// Legal pages (lib/legal) and admin screens are out of scope. Docs front matter keeps its
// `updated` field for the build; only the body is checked here.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "..");
const BANNED: [string, RegExp][] = [
  ["a date", /\b20\d\d-\d{2}-\d{2}\b|\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+20\d\d\b/i],
  ["last checked / checked against USAM records", /last checked|checked against (?:usam )?records|آخر تحقق/i],
  ["as of", /\bas of\b/i],
  ["coming soon", /coming soon|\bcoming\b.*\bsoon\b|قريبًا|قريبا/i],
  ["beta", /\bbeta\b/i],
  ["not monitored", /not[_ ]monitored|does not (?:currently )?(?:have|run) live service monitoring|غير مراقَب/i],
  ["updated / published stamp", /\bupdated \d|\bpublished (?:on )?\d|آخر تحديث \d|نُشر في/i],
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const body = (file: string) => {
  const text = readFileSync(file, "utf8");
  return file.endsWith(".mdx") ? text.replace(/^---[\s\S]*?\n---\n/, "") : text;
};

const FILES = [
  join(ROOT, "lib", "copy", "en.ts"),
  join(ROOT, "lib", "copy", "ar.ts"),
  join(ROOT, "lib", "docs", "ui.ts"),
  ...walk(join(ROOT, "content", "docs")).filter((f) => f.endsWith(".mdx")),
];

describe("public copy is clean", () => {
  it.each(FILES.map((f) => [relative(ROOT, f), f] as const))("%s", (_name, file) => {
    const text = body(file);
    for (const [label, re] of BANNED) {
      const line = text.split("\n").findIndex((l) => re.test(l));
      expect(line === -1 ? "ok" : `${label} at ${_name}:${line + 1}`).toBe("ok");
    }
  });
});
