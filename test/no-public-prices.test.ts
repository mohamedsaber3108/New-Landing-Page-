// Owner order (next round, part A): usamif.com shows no prices. Legal pages and the
// Payment Security doc keep their legal wording. Admin screens are out of scope.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "..");
const CUR = "(?:EGP|USD|SAR|AED|\\$|€|£|جنيه|ج\\.م\\.?|دولار|ريال|درهم)";
const NUM = "[0-9٠-٩][0-9٠-٩,٬.٫]*";
// "$" only counts before a number ($249); after a number it is template-string syntax in code.
const PRICE = new RegExp(`${CUR}\\s*${NUM}|${NUM}\\s*${CUR.replace("\\$|", "")}`, "i");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const PUBLIC = [
  ...walk(join(ROOT, "lib", "copy")),
  ...walk(join(ROOT, "lib", "marketing")),
  ...walk(join(ROOT, "content", "docs")).filter((f) => f.endsWith(".mdx") && !f.includes("payment-security")),
  ...walk(join(ROOT, "components")).filter((f) => !f.includes(join("components", "admin"))),
  join(ROOT, "data", "products.ts"),
];

describe("no price on any public page", () => {
  it.each(PUBLIC.map((f) => [relative(ROOT, f), f] as const))("%s has no currency next to a number", (_name, file) => {
    const text = readFileSync(file, "utf8");
    const hit = text.split("\n").findIndex((line) => PRICE.test(line));
    expect(hit === -1 ? "none" : `${_name}:${hit + 1}`).toBe("none");
  });
});
