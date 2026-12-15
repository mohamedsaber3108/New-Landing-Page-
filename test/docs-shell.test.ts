// Docs shell and tree: lookups, prev/next, Markdown copy and the server HTML of /docs.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { allPages, breadcrumb, docsTree, findPage, navTree, POPULAR_SECTIONS, prevNext, suggested } from "@/lib/docs/nav";
import { docsMetadata } from "@/lib/docs/meta";
import { DocsShell } from "@/components/docs/docs-shell";
import { DocsArticle, DocsHome } from "@/components/docs/docs-views";
import { SITE_CONTACT } from "@/lib/site-contact";
import { withoutTodos } from "@/lib/docs/todos.mjs";
import { headings } from "../scripts/docs-parse.mjs";

describe.each(["en", "ar"] as const)("docs (%s)", (locale) => {
  const tree = docsTree(locale);
  const pages = allPages(tree);

  it("every page has a title, a summary, a known section and a unique slug", () => {
    expect(pages.length).toBe(55);
    for (const p of pages) {
      expect(p.title.trim()).not.toBe("");
      expect(p.summary.trim()).not.toBe("");
      expect(tree.sections.some((s) => s.id === p.section)).toBe(true);
      expect(p.slug.startsWith(p.section + "/")).toBe(true);
    }
    expect(new Set(pages.map((p) => p.slug)).size).toBe(pages.length);
  });

  it("sections follow _meta.json: Communities after Kids, Developers after Enterprises", () => {
    expect(tree.sections.map((s) => s.id)).toEqual(["getting-started", "education", "career", "freelancing", "languages", "kids-and-families", "communities", "ai-guides", "payments-and-billing", "account-and-privacy", "enterprises-and-government", "developers", "help"]);
    expect(POPULAR_SECTIONS).toEqual(["getting-started", "education", "career", "freelancing"]);
  });

  it("AI guides: overview, the four guides (Masar, Rasheed, Daleel, Azouz), bring your own key", () => {
    expect(tree.sections.find((s) => s.id === "ai-guides")!.pages.map((p) => p.slug.split("/")[1])).toEqual(["ai-guides-overview", "masar", "rasheed", "daleel", "azouz", "bring-your-own-key"]);
  });

  it("child pages point at a real parent in the same section", () => {
    for (const p of pages.filter((x) => x.parent)) expect(findPage(tree, p.parent!)?.section).toBe(p.section);
  });

  it("breadcrumb, prev/next and suggested follow sidebar order", () => {
    const page = pages[1];
    expect(breadcrumb(tree, page).map((c) => c.label)).toEqual([tree.sections.find((s) => s.id === page.section)!.title, page.title]);
    expect(prevNext(tree, page)).toEqual({ prev: pages[0], next: pages[2] });
    expect(prevNext(tree, pages[0]).prev).toBeNull();
    expect(prevNext(tree, pages[pages.length - 1]).next).toBeNull();
    for (const p of pages) expect(suggested(tree, p).map((x) => x.slug)).not.toContain(p.slug);
  });

  // Copy page is the visitor view: headings of sections that hold only TODO notes are left out.
  it("Copy page Markdown starts with the title and summary and keeps every visible heading", () => {
    for (const p of pages) {
      expect(p.markdown.startsWith(`# ${p.title}\n\n${p.summary}\n`)).toBe(true);
      for (const h of headings(withoutTodos(p.body))) expect(p.markdown).toContain(`${h.level === 2 ? "##" : "###"} ${h.text}`);
      expect(p.markdown).not.toMatch(/TODO|مطلوب من المالك/);
      expect(p.markdown).not.toMatch(/<(Callout|Steps|Step|Tabs|Tab|CardGrid|Card|Todo|SupportEmail|SupportAddress)\b/);
    }
  });

  it("contact page shows the official e-mail and address from lib/site-contact.ts", () => {
    const page = findPage(tree, "help/contact-support")!;
    const html = renderToStaticMarkup(createElement(DocsArticle, { locale, tree, page }));
    expect(html).toContain(SITE_CONTACT.email);
    expect(html).toContain(SITE_CONTACT.address[locale]);
    expect(page.markdown).toContain(SITE_CONTACT.email);
  });

  it("the sidebar tree sent to the browser carries no page bodies", () => {
    const json = JSON.stringify(navTree(tree));
    expect(json).not.toContain('"body"');
    expect(json).not.toContain('"markdown"');
    expect(json.length).toBeLessThan(8000);
  });

  it("metadata: title, description, canonical and Open Graph per page", () => {
    const page = pages[0];
    const m = docsMetadata(locale, page);
    expect(m.description).toBe(page.summary);
    expect(m.alternates?.canonical).toBe(`/docs/${page.slug}`);
    expect(m.openGraph).toMatchObject({ title: m.title, description: page.summary, locale: locale === "ar" ? "ar_AR" : "en_US" });
  });

  it("server HTML: direction, no dead links, no Sign up or Learn, Developers link, edit link, feedback buttons", () => {
    const home = renderToStaticMarkup(createElement(DocsShell, { locale, tree: navTree(tree), currentSlug: null, crumbs: [{ label: "x" }], markdown: null }, createElement(DocsHome, { locale, tree })));
    const article = renderToStaticMarkup(createElement(DocsShell, { locale, tree: navTree(tree), currentSlug: pages[0].slug, crumbs: breadcrumb(tree, pages[0]), markdown: pages[0].markdown }, createElement(DocsArticle, { locale, tree, page: pages[0] })));
    for (const html of [home, article]) {
      expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(html).not.toMatch(/href="#"/);
      expect(html).toContain('href="/docs/getting-started/create-an-account" class="docs-signup"');
      expect(html).toContain('href="https://edu.usamif.com/"');
      expect(html).toContain('href="/docs/developers/developers-overview"');
      for (const m of html.matchAll(/href="(\/docs[^"#]*)"/g)) expect(m[1] === "/docs" || !!findPage(tree, m[1].replace(/^\/docs\//, ""))).toBe(true);
    }
    expect(article).toContain('aria-current="page"');
    expect(article).toContain(`href="${pages[0].editUrl}"`);
    expect(pages[0].editUrl).toBe(`https://github.com/mohamedsaber3108/New-Landing-Page-/edit/main/content/docs/${locale}/${pages[0].slug}.mdx`);
    expect((article.match(/class="docs-pill"/g) ?? []).length).toBe(2);
    expect((home.match(/class="docs-card docs-card-tall"/g) ?? []).length).toBe(4);
  });
});
