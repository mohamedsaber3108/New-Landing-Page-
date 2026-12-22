import { describe, expect, it } from "vitest";
import { llmsFull, llmsIndex, securityTxt } from "@/lib/seo/llms";
import { allPages, docsTree } from "@/lib/docs/nav";

describe("llms.txt", () => {
  it("lists every Docs page in both languages with its summary", () => {
    const text = llmsIndex();
    for (const l of ["en", "ar"] as const) {
      for (const p of allPages(docsTree(l))) expect(text).toContain(`[${p.title}](`), expect(text).toContain(`/docs/${p.slug})`);
    }
    expect(text.startsWith("# USAM")).toBe(true);
  });

  it("llms-full.txt holds the text of every page", () => {
    const text = llmsFull();
    for (const l of ["en", "ar"] as const) {
      for (const p of allPages(docsTree(l))) expect(text).toContain(p.markdown.trim().slice(0, 40));
    }
  });
});

describe("security.txt", () => {
  it("has Contact and an Expires one year ahead, per RFC 9116", () => {
    const now = new Date("2030-03-04T05:06:07Z");
    const text = securityTxt(now);
    expect(text).toMatch(/^Contact: mailto:support@usamif\.com$/m);
    expect(text).toMatch(/^Expires: 2031-03-04T05:06:07\.000Z$/m);
    expect(text).toContain("/docs/developers/report-a-security-issue");
  });
});
