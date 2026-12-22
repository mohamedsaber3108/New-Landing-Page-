// Docs content system (D2), content rules (D3) and search (D4).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import MiniSearch from "minisearch";
import { parseBody, headings, toMarkdown, slugify } from "../scripts/docs-parse.mjs";
import { frontMatterProblems, splitFrontMatter } from "../scripts/docs-frontmatter.mjs";
import { readSources, siteContact, validate } from "../scripts/build-docs.mjs";
import { normalizeSearch, processTerm, tokenize } from "@/lib/docs/normalize.mjs";
import { snippet } from "@/components/docs/docs-search";
import { allPages, docsHash, docsTree, findPage } from "@/lib/docs/nav";
import { SITE_CONTACT } from "@/lib/site-contact";
import { SOCIAL_LINKS } from "@/lib/footer-links";
import { routes } from "@/data/products";

const hl = (code: string) => `<pre>${code}</pre>`;

describe("front matter and the build check", () => {
  it("a page without title or summary is reported", () => {
    expect(frontMatterProblems({ summary: "x" })).toContain("missing title");
    expect(frontMatterProblems({ title: "x" })).toContain("missing summary");
    expect(frontMatterProblems({ title: "x", summary: " " })).toContain("missing summary");
    expect(frontMatterProblems({ title: "x", summary: "y", order: "1", updated: "2026-12-10" })).toEqual([]);
    expect(frontMatterProblems({ title: "x", summary: "y", colour: "red" })).toContain("unknown key colour");
  });
  it("splits front matter from the body", () => {
    expect(splitFrontMatter('---\ntitle: "A: b"\nsummary: c\n---\n\n## H\n')).toEqual({ data: { title: "A: b", summary: "c" }, body: "\n## H\n" });
  });
  it("the committed content passes and the generated files are up to date", () => {
    const { files, hash } = readSources();
    expect(validate(files)).toEqual([]);
    expect(docsHash()).toBe(hash);
    for (const l of ["en", "ar"]) expect(JSON.parse(readFileSync(`public/docs-search/${l}.json`, "utf8")).hash).toBe(hash);
  });
  it("reads the contact details from lib/site-contact.ts", () => {
    expect(siteContact()).toEqual({ email: SITE_CONTACT.email, address: { en: SITE_CONTACT.address.en, ar: SITE_CONTACT.address.ar } });
  });
});

describe("MDX parser", () => {
  const src = [
    "## Start here", "", "Some **bold** and `code` and a [link](/guide).", "",
    "<Callout type=\"tip\">", "Inside a callout.", "</Callout>", "",
    "<Steps>", "<Step title=\"One\">", "First.", "</Step>", "<Step title=\"Two\">", "Second.", "</Step>", "</Steps>", "",
    "<Tabs>", "<Tab label=\"A\">", "### Inside tab", "", "Tab A.", "</Tab>", "<Tab label=\"B\">", "Tab B.", "</Tab>", "</Tabs>", "",
    "<CardGrid>", "<Card title=\"C\" href=\"/docs/x\" icon=\"book\">Card text.</Card>", "</CardGrid>", "",
    "```bash", "npm run build", "```", "",
    "<Video src=\"/v.mp4\" poster=\"/v.jpg\" caption=\"Clip\" />",
    "<Image src=\"/i.png\" alt=\"Alt\" caption=\"Cap\" width=\"800\" height=\"450\" />",
    "<Todo>Owner text.</Todo>", "<SupportEmail />",
    "## Start here",
  ].join("\n");
  const tree = parseBody(src, { highlight: hl });

  it("builds every component", () => {
    expect(tree.map((b: { t: string }) => b.t)).toEqual(["h2", "p", "callout", "steps", "tabs", "cards", "code", "video", "image", "todo", "contact", "h2"]);
  });
  it("gives repeated headings unique ids and finds headings inside tabs", () => {
    expect(headings(tree).map((h: { id: string }) => h.id)).toEqual(["start-here", "inside-tab", "start-here-2"]);
  });
  it("Arabic headings keep Arabic ids without vowel marks", () => {
    expect(slugify("نظرةٌ عامة")).toBe("نظرة-عامة");
  });
  it("turns the page into plain Markdown", () => {
    const md = toMarkdown(tree, { title: "T", summary: "S", contact: { email: "e@x", address: "addr" } });
    expect(md).toContain("# T\n\nS\n");
    expect(md).toContain("**Tip:**\n> Inside a callout.");
    expect(md).toContain("1. **One**");
    expect(md).toContain("- [C](/docs/x): Card text.");
    expect(md).toContain("```bash\nnpm run build\n```");
    expect(md).toContain("> TODO (owner to fill): Owner text.");
    expect(md).toContain("e@x");
  });
  it.each([
    ["an unknown component", "<Banner>\nx\n</Banner>"],
    ["raw HTML", "<div>x</div>"],
    ["an unclosed component", "<Callout type=\"note\">\nx"],
    ["a bad callout type", "<Callout type=\"loud\">\nx\n</Callout>"],
    ["an H1 in the body", "# Title"],
    ["an image without alt", "<Image src=\"/a.png\" />"],
  ])("rejects %s", (_n, body) => {
    expect(() => parseBody(body, { highlight: hl })).toThrow();
  });
});

describe.each(["en", "ar"] as const)("content rules (%s)", (locale) => {
  const tree = docsTree(locale);
  const pages = allPages(tree);
  const links = (nodes: unknown): string[] => JSON.stringify(nodes).match(/"href":"([^"]+)"/g)?.map((m) => m.slice(8, -1)) ?? [];

  it("every link goes to a real page", () => {
    const internalSite = new Set(Object.keys(routes).map((r) => `/${r}`));
    const external = new Set(["https://edu.usamif.com", "https://jobs.usamif.com", "https://freelancing-platform.usamif.com", "https://kids.usamif.com", "https://languages.usamif.com/", "https://communities.usamif.com/", "https://edu.usamif.com/ai-coach", "https://edu.usamif.com/pricing", "https://jobs.usamif.com/pricing", "https://freelancing-platform.usamif.com/pricing", "https://kids.usamif.com/pricing", "https://languages.usamif.com/#pricing", "https://communities.usamif.com/pricing", ...SOCIAL_LINKS.map((l) => l.href)]);
    for (const p of pages) {
      for (const h of links(p.body)) {
        if (h.startsWith("/docs/")) expect(findPage(tree, h.slice(6)), `${p.slug} -> ${h}`).toBeTruthy();
        else if (h.startsWith("/")) expect(internalSite.has(h), `${p.slug} -> ${h}`).toBe(true);
        else if (h.startsWith("mailto:")) expect(h).toBe(`mailto:${SITE_CONTACT.email}`);
        else expect(external.has(h), `${p.slug} -> ${h}`).toBe(true);
      }
    }
  });
  it("every starter page has 2 to 4 sections", () => {
    for (const p of pages) {
      const n = p.toc.filter((h) => h.level === 2).length;
      expect(n, p.slug).toBeGreaterThanOrEqual(2);
      expect(n, p.slug).toBeLessThanOrEqual(4);
    }
  });
  it("guide names use the agreed spelling (Masar, Rasheed, Daleel, Azouz)", () => {
    const all = JSON.stringify(pages);
    expect(all).not.toMatch(/Rashid|Dalel|Dalil|Azzouz/);
  });
});

describe("Arabic search normalisation", () => {
  it("removes vowel marks and tatweel, unifies alef, ya and ta marbuta", () => {
    expect(normalizeSearch("إِدارةُ")).toBe("اداره");
    expect(normalizeSearch("أحمد")).toBe(normalizeSearch("احمد"));
    expect(normalizeSearch("آمن")).toBe("امن");
    expect(normalizeSearch("مـسـار")).toBe("مسار");
    expect(normalizeSearch("مستوى")).toBe("مستوي");
    expect(normalizeSearch("Éducation")).toBe("education");
  });
  it("the built Arabic index finds a page with and without vowel marks or hamza", () => {
    const raw = JSON.parse(readFileSync("public/docs-search/ar.json", "utf8"));
    const opts = { fields: ["title", "headings", "text"], storeFields: ["title", "section", "text"], tokenize, processTerm, searchOptions: { prefix: true, processTerm, tokenize } };
    const index = MiniSearch.loadJSON(JSON.stringify(raw.index), opts);
    const ids = (q: string) => index.search(q).map((r) => r.id);
    expect(ids("الاسترداد")).toContain("payments-and-billing/refunds-and-cancellations");
    expect(ids("الإسترداد")).toContain("payments-and-billing/refunds-and-cancellations");
    expect(ids("الدَّعم")).toContain("help/contact-support");
    expect(ids("zzzzqqq")).toEqual([]);
  });
  it("the English index ranks a title match first", () => {
    const raw = JSON.parse(readFileSync("public/docs-search/en.json", "utf8"));
    const index = MiniSearch.loadJSON(JSON.stringify(raw.index), { fields: ["title", "headings", "text"], storeFields: ["title"], tokenize, processTerm, searchOptions: { boost: { title: 3, headings: 2 }, prefix: true, processTerm, tokenize } });
    expect(index.search("refunds")[0].id).toBe("payments-and-billing/refunds-and-cancellations");
  });
  it("snippets mark the matching words", () => {
    const parts = snippet("You can ask for a refund on the platform where you paid.", "refund");
    expect(parts.filter((p) => p.hit).map((p) => p.text.trim())).toEqual(["refund"]);
    const ar = snippet("يمكنك طلب الاسترداد من المنصة.", "الإسترداد");
    expect(ar.filter((p) => p.hit).map((p) => p.text.trim())).toEqual(["الاسترداد"]);
  });
});
