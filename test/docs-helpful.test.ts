import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { knownContentIds } from "@/lib/api/content";
import { allPages, docsTree } from "@/lib/docs/nav";
import { DocsHelpful } from "@/components/docs/docs-islands";

describe("Docs: was this helpful", () => {
  it("every Docs page is a known feedback id, and ids fit the 80 character limit", () => {
    const ids = knownContentIds();
    for (const l of ["en", "ar"] as const) {
      for (const p of allPages(docsTree(l))) {
        expect(ids.has(`docs:${p.slug}`)).toBe(true);
        expect(`docs:${p.slug}`.length).toBeLessThanOrEqual(80);
      }
    }
    expect(ids.has("docs:not/a/page")).toBe(false);
  });

  it("renders the question with yes and no buttons", () => {
    const html = renderToStaticMarkup(createElement(DocsHelpful, { contentId: "docs:x", locale: "en", labels: { helpful: "Was this helpful?", yes: "Yes", no: "No", thanks: "Thanks" } }));
    expect(html).toContain("Was this helpful?");
    expect(html.match(/<button/g)).toHaveLength(2);
  });
});
