// Phase 3 (landing upgrade): the shorter home page.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("cloudflare:workers", () => ({ env: {} }));
import { products } from "@/data/products";
import { USAMSite } from "@/components/usam-site";
import { homeCopy } from "@/lib/copy/home";

const main = (locale: "en" | "ar") => {
  const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }));
  return html.slice(html.indexOf('<main id="main-content"'), html.indexOf("</main>"));
};
const shape = (v: unknown): unknown => Array.isArray(v) ? v.map(shape) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v;

describe("home page text", () => {
  it("has the same shape in both languages, with no empty text", () => {
    expect(shape(homeCopy.ar)).toEqual(shape(homeCopy.en));
    expect(JSON.stringify(homeCopy)).not.toContain('""');
    expect(homeCopy.ar.audience.items.map((a) => a.href)).toEqual(homeCopy.en.audience.items.map((a) => a.href));
  });
  it("has one good reply, and only the four rooms the Docs name", () => {
    const docs = readFileSync("content/docs/en/communities/four-rooms.mdx", "utf8");
    for (const l of ["en", "ar"] as const) {
      expect(homeCopy[l].languages.replies.filter((r) => r.good)).toHaveLength(1);
      expect(homeCopy[l].communities.rooms).toHaveLength(4);
      for (const r of homeCopy[l].communities.rooms) expect(docs).toContain(`**${r.room}:**`);
    }
  });
});

describe.each(["en", "ar"] as const)("home page (%s)", (locale) => {
  it("links each product from the main part one to three times", () => {
    const html = main(locale);
    for (const p of products) {
      const n = html.split(`href="${p.domain}`).length - 1;
      expect(n, p.id).toBeGreaterThan(0);
      expect(n, p.id).toBeLessThanOrEqual(3);
    }
  });
  it("has all six chapters and one tab for each", () => {
    const html = main(locale);
    for (const p of products) {
      expect(html).toContain(`id="platform-${p.id}"`);
      expect(html).toContain(`aria-controls="platform-${p.id}"`);
    }
    expect(html.match(/role="tab"/g)).toHaveLength(6);
  });
  it("points to /pricing and shows no price", () => {
    const html = main(locale);
    expect(html).toMatch(/id="packages"[\s\S]*href="\/pricing"/);
    expect(html).not.toMatch(/\$\s?\d|EGP|جنيه/);
  });
});
