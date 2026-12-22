import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { routes } from "@/data/products";
import { routeMetadata, siteMetadata } from "@/lib/site-metadata";
import { docsMetadata } from "@/lib/docs/meta";

const file = (url: string) => join(__dirname, "..", "public", url);
const imageOf = (m: ReturnType<typeof siteMetadata>) => {
  const imgs = m.openGraph?.images as { url: string; width: number; height: number }[];
  return imgs[0];
};

describe("Open Graph images", () => {
  it("every page type points to a real 1200 by 630 PNG, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const all = [
        siteMetadata(locale),
        docsMetadata(locale, null),
        ...Object.keys(routes).map((slug) => routeMetadata(locale, slug, { title: "x", intro: "y" })),
      ];
      for (const m of all) {
        const img = imageOf(m);
        expect(existsSync(file(img.url)), img.url).toBe(true);
        expect([img.width, img.height]).toEqual([1200, 630]);
        const png = readFileSync(file(img.url));
        expect(png.readUInt32BE(16)).toBe(1200);
        expect(png.readUInt32BE(20)).toBe(630);
        expect((m.twitter as { card: string }).card).toBe("summary_large_image");
      }
    }
  });
});
