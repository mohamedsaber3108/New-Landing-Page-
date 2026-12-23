// Redesign P2.2: no admin component writes its own words. Every visible string comes from
// lib/admin/*copy.ts. This reads the JSX of every admin component and fails on a literal text
// node or on a literal accessible name (aria-label, title, placeholder, alt, label).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const DIR = join(ROOT, "components", "admin");

// Key names printed on a keyboard are the only literal words allowed.
const ALLOWED_TEXT = new Set(["Ctrl K"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

function strip(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}

export function literalWords(src: string): string[] {
  const s = strip(src);
  const found: string[] = [];
  // Text between tags that looks like words (code such as "a ? b : c" has ?, :, &, |, ( or = and is skipped).
  for (const m of s.matchAll(/(?<![=-])>\s*([^<>{}=\n;()?:&|]*[A-Za-z\u0600-\u06FF][^<>{}=\n;()?:&|]*?)\s*</g)) {
    const t = m[1].trim();
    if (/[A-Za-z\u0600-\u06FF]{2,}/.test(t) && !ALLOWED_TEXT.has(t)) found.push(t);
  }
  for (const m of s.matchAll(/\b(aria-label|aria-description|title|placeholder|alt|label)="([^"]*[A-Za-z\u0600-\u06FF][^"]*)"/g)) found.push(m[2]);
  return found;
}

describe("admin components have no literal words", () => {
  it.each(walk(DIR).map((f) => [relative(ROOT, f), f] as const))("%s", (_name, file) => {
    expect(literalWords(readFileSync(file, "utf8"))).toEqual([]);
  });

  it("the check itself catches a literal word", () => {
    expect(literalWords("<p>Hello world</p>")).toEqual(["Hello world"]);
    expect(literalWords('<button aria-label="Close">{x}</button>')).toEqual(["Close"]);
    expect(literalWords("<p>{t.hello}</p>")).toEqual([]);
  });
});
