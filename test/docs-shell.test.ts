// D1 docs shell: tree, lookups, Copy page Markdown and the server HTML of /docs.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { allPages, breadcrumb, docsTree, findPage, pageMarkdown, suggested, tocOf } from "@/lib/docs/nav";
import { DocsShell } from "@/components/docs/docs-shell";
import { DocsArticle, DocsHome } from "@/components/docs/docs-views";
import { SITE_CONTACT } from "@/lib/site-contact";

describe.each(["en", "ar"] as const)("docs (%s)", (locale) => {
  const tree = docsTree(locale);
  const pages = allPages(tree);

  it("every page has a title, a summary, a known section and a unique slug", () => {
    expect(pages.length).toBeGreaterThan(0);
    for (const p of pages) {
      expect(p.title.trim()).not.toBe("");
      expect(p.summary.trim()).not.toBe("");
      expect(tree.sections.some((s) => s.id === p.section)).toBe(true);
      expect(p.slug.startsWith(p.section + "/")).toBe(true);
    }
    expect(new Set(pages.map((p) => p.slug)).size).toBe(pages.length);
  });

  it("child pages point at a real parent in the same section", () => {
    for (const p of pages.filter((x) => x.parent)) {
      const parent = findPage(tree, p.parent!);
      expect(parent?.section).toBe(p.section);
    }
  });

  it("breadcrumb is section then page; TOC lists H2 and H3 in order", () => {
    const page = pages[0];
    expect(breadcrumb(tree, page).map((c) => c.label)).toEqual([tree.sections.find((s) => s.id === page.section)!.title, page.title]);
    const toc = tocOf(page.blocks);
    expect(toc.length).toBeGreaterThan(0);
    expect(toc.every((t) => t.level === 2 || t.level === 3)).toBe(true);
    expect(new Set(toc.map((t) => t.id)).size).toBe(toc.length);
  });

  it("suggested articles never include the page itself", () => {
    for (const p of pages) expect(suggested(tree, p).map((x) => x.slug)).not.toContain(p.slug);
  });

  it("Copy page returns Markdown with the title, summary and headings", () => {
    const page = pages[0];
    const md = pageMarkdown(page);
    expect(md.startsWith(`# ${page.title}\n\n${page.summary}\n`)).toBe(true);
    for (const t of tocOf(page.blocks)) expect(md).toContain(`${t.level === 2 ? "##" : "###"} ${t.text}`);
  });

  it("the support e-mail comes from lib/site-contact.ts", () => {
    const contact = findPage(tree, "help/contact-support")!;
    expect(contact.blocks).toContainEqual({ type: "p", text: SITE_CONTACT.email });
  });

  it("server HTML: direction, no dead links, no Sign up, no invented bottom links", () => {
    const home = renderToStaticMarkup(createElement(DocsShell, { locale, tree, currentSlug: null, crumbs: [{ label: "x" }], markdown: null }, createElement(DocsHome, { locale, tree })));
    const article = renderToStaticMarkup(createElement(DocsShell, { locale, tree, currentSlug: pages[0].slug, crumbs: breadcrumb(tree, pages[0]), markdown: pageMarkdown(pages[0]) }, createElement(DocsArticle, { locale, tree, page: pages[0] })));
    for (const html of [home, article]) {
      expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(html).not.toMatch(/href="#"/);
      expect(html).not.toMatch(/Sign up|Developers|Learn<\/span>/);
      const internal = [...html.matchAll(/href="(\/docs[^"#]*)"/g)].map((m) => m[1]);
      for (const h of internal) expect(h === "/docs" || !!findPage(tree, h.replace(/^\/docs\//, ""))).toBe(true);
    }
    expect(article).toContain('aria-current="page"');
  });
});
