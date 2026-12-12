// Docs tree and lookups. Pure functions (no React, no browser APIs), unit tested.

import generated from "./generated/docs.json";
import type { DocsLocale, DocsNavTree, DocsPage, DocsSection, DocsTree } from "./types";

type Generated = { hash: string; langs: Record<DocsLocale, { sections: DocsSection[]; pages: DocsPage[] }> };
const data = generated as unknown as Generated;

export function docsTree(locale: DocsLocale): DocsTree {
  const { sections, pages } = data.langs[locale];
  return {
    sections: [...sections]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({ ...s, pages: pages.filter((p) => p.section === s.id).sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug)) })),
  };
}

/** The sidebar tree without page bodies (sent to the browser). */
export function navTree(tree: DocsTree): DocsNavTree {
  return { sections: tree.sections.map((s) => ({ ...s, pages: s.pages.map(({ slug, title, icon, parent }) => ({ slug, title, icon, parent })) })) };
}

/** Pages in sidebar order: each section, parents before their children. */
export function allPages(tree: DocsTree): DocsPage[] {
  return tree.sections.flatMap((s) => s.pages.filter((p) => !p.parent).flatMap((p) => [p, ...s.pages.filter((c) => c.parent === p.slug)]));
}

export function findPage(tree: DocsTree, slug: string): DocsPage | undefined {
  return allPages(tree).find((p) => p.slug === slug);
}

/** Section title, then page title; the section is plain text, like on linear.app/docs. */
export function breadcrumb(tree: DocsTree, page: DocsPage): { label: string; href?: string }[] {
  const section = tree.sections.find((s) => s.id === page.section);
  return [{ label: section?.title ?? page.section }, { label: page.title, href: `/docs/${page.slug}` }];
}

/** Up to three other pages: same section first, then the next sections, in sidebar order. */
export function suggested(tree: DocsTree, page: DocsPage, max = 3): DocsPage[] {
  const all = allPages(tree);
  const i = all.findIndex((p) => p.slug === page.slug);
  const after = [...all.slice(i + 1), ...all.slice(0, Math.max(i, 0))];
  return [...after.filter((p) => p.section === page.section), ...after.filter((p) => p.section !== page.section)].slice(0, max);
}

/** Previous and next page in sidebar order. */
export function prevNext(tree: DocsTree, page: DocsPage): { prev: DocsPage | null; next: DocsPage | null } {
  const all = allPages(tree);
  const i = all.findIndex((p) => p.slug === page.slug);
  return { prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}

/** Home page: the four Popular sections, then the rest (owner order, D3). */
export const POPULAR_SECTIONS = ["getting-started", "education", "career", "freelancing"];

export function docsHash(): string {
  return data.hash;
}
