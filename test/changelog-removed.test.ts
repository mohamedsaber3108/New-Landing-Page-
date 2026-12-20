// The /changelog page is removed: no route, no footer or sitemap link, no data file, no CSS.
// The site shows no dates or internal work notes from it.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { routes } from "@/data/products";
import { SITEMAP_PATHS } from "@/lib/site";
import { siteCopy } from "@/lib/copy";

describe("changelog is gone", () => {
  it("is not a route, so the catch-all answers 404", () => {
    expect(Object.hasOwn(routes, "changelog")).toBe(false);
    for (const l of ["en", "ar"] as const) expect(Object.hasOwn(siteCopy[l].routes, "changelog")).toBe(false);
  });

  it("is not in the sitemap or any footer or directory link", () => {
    expect(SITEMAP_PATHS).not.toContain("/changelog");
    expect(JSON.stringify(siteCopy)).not.toContain("/changelog");
  });

  it("has no data file and no styles left", () => {
    expect(existsSync("lib/marketing/changelog.ts")).toBe(false);
    expect(readFileSync("app/globals.css", "utf8")).not.toContain("changelog");
    expect(readFileSync("components/page-content.tsx", "utf8")).not.toMatch(/changelog/i);
  });
});
