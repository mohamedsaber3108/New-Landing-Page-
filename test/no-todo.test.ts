// TODO notes ("TODO, owner to fill" / "مطلوب من المالك") are for review only.
// Outside `npm run dev` (NODE_ENV=development) the /docs and /preview HTML must
// contain no TODO text; a page whose sections are all TODO shows only "Coming soon".
// The built server is checked too, in e2e/no-todo.spec.mjs.

import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { allPages, docsTree } from "@/lib/docs/nav";
import { showTodos, visibleBody, withoutTodos } from "@/lib/docs/todos.mjs";
import { DocsArticle, DocsHome } from "@/components/docs/docs-views";
import { AboutView, CareersView, ChangelogView, ContactView, CustomersView, MethodView, MkHome, PricingView, ProductPageView, SecurityView, StoryView } from "@/components/marketing/mk-views";
import { PRODUCT_PAGE_SLUGS, productPageData } from "@/lib/marketing/pages";

const BANNED = /TODO|مطلوب من المالك|owner to fill/i;
const LOCALES = ["en", "ar"] as const;
const VIEWS: [string, ComponentType<{ locale: "en" | "ar" }>][] = [
  ["home", MkHome], ["pricing", PricingView], ["customers", CustomersView], ["story", StoryView], ["changelog", ChangelogView],
  ["about", AboutView], ["careers", CareersView], ["method", MethodView], ["security", SecurityView], ["contact", ContactView],
];

afterEach(() => vi.unstubAllEnvs());

describe("TODO visibility switch", () => {
  it("is on only in the dev server", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(showTodos()).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect(showTodos()).toBe(false);
    vi.stubEnv("NODE_ENV", "test");
    expect(showTodos()).toBe(false);
  });

  it("drops TODO notes and the headings they leave empty", () => {
    const body = [
      { t: "h2", id: "a", c: [] }, { t: "p", c: [{ t: "text", v: "real" }] },
      { t: "h2", id: "b", c: [] }, { t: "todo", c: [] },
      { t: "h2", id: "c", c: [] }, { t: "h3", id: "c1", c: [] }, { t: "todo", c: [] }, { t: "h3", id: "c2", c: [] }, { t: "p", c: [] },
      { t: "callout", kind: "note", c: [{ t: "todo", c: [] }] },
    ];
    expect(withoutTodos(body).map((n: { t: string; id?: string }) => n.id ?? n.t)).toEqual(["a", "p", "c", "c2", "p"]);
    expect(withoutTodos([{ t: "h2", id: "x", c: [] }, { t: "todo", c: [] }])).toEqual([]);
    expect(visibleBody(body, true)).toBe(body);
  });
});

describe.each(LOCALES)("production HTML has no TODO (%s)", (locale) => {
  const tree = docsTree(locale);

  it("/docs home", () => {
    expect(renderToStaticMarkup(createElement(DocsHome, { locale, tree }))).not.toMatch(BANNED);
  });

  it.each(allPages(docsTree(locale)).map((p) => p.slug))("/docs/%s", (slug) => {
    const page = allPages(tree).find((p) => p.slug === slug)!;
    const html = renderToStaticMarkup(createElement(DocsArticle, { locale, tree, page }));
    expect(html).not.toMatch(BANNED);
    expect(page.markdown).not.toMatch(BANNED);
    // All-TODO page: only the title and "Coming soon".
    if (withoutTodos(page.body).length === 0) expect(html).toContain(locale === "ar" ? "قريبًا" : "Coming soon");
  });

  it.each(VIEWS)("/preview %s", (_n, View) => {
    expect(renderToStaticMarkup(createElement(View, { locale }))).not.toMatch(BANNED);
  });

  it.each(PRODUCT_PAGE_SLUGS)("/preview/%s", (slug) => {
    expect(renderToStaticMarkup(createElement(ProductPageView, { page: productPageData(locale, slug), locale }))).not.toMatch(BANNED);
  });

  it("all-TODO preview pages show only Coming soon", () => {
    const soon = locale === "ar" ? "قريبًا" : "Coming soon";
    for (const V of [CustomersView, StoryView, CareersView]) expect(renderToStaticMarkup(createElement(V, { locale }))).toContain(soon);
  });
});

describe.each(LOCALES)("npm run dev keeps TODOs visible (%s)", (locale) => {
  it("docs and preview show the TODO notes", () => {
    vi.stubEnv("NODE_ENV", "development");
    const tree = docsTree(locale);
    const label = locale === "ar" ? "مطلوب من المالك" : "TODO, owner to fill";
    const withTodo = allPages(tree).find((p) => p.body.some((b) => b.t === "todo"))!;
    expect(renderToStaticMarkup(createElement(DocsArticle, { locale, tree, page: withTodo }))).toContain(label);
    expect(renderToStaticMarkup(createElement(PricingView, { locale }))).toContain(label);
    expect(renderToStaticMarkup(createElement(CustomersView, { locale }))).toContain("mk-todo");
  });
});
