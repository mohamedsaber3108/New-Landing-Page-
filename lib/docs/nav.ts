// Docs tree, lookups and the "Copy page" Markdown. Pure functions (no React,
// no browser APIs) so they are unit tested and run on the server.

import type { DocsBlock, DocsLocale, DocsPage, DocsTree, TocItem } from "./types";
import { samplePages, sampleSections } from "./sample";

export function docsTree(locale: DocsLocale): DocsTree {
  const pages = samplePages(locale);
  return {
    sections: sampleSections(locale)
      .sort((a, b) => a.order - b.order)
      .map((s) => ({ ...s, pages: pages.filter((p) => p.section === s.id).sort((a, b) => a.order - b.order) })),
  };
}

export function allPages(tree: DocsTree): DocsPage[] {
  return tree.sections.flatMap((s) => s.pages);
}

export function findPage(tree: DocsTree, slug: string): DocsPage | undefined {
  return allPages(tree).find((p) => p.slug === slug);
}

/** Section title, then page title; the section is not a link (Linear shows it as plain text). */
export function breadcrumb(tree: DocsTree, page: DocsPage): { label: string; href?: string }[] {
  const section = tree.sections.find((s) => s.id === page.section);
  return [{ label: section?.title ?? page.section }, { label: page.title, href: `/docs/${page.slug}` }];
}

export function tocOf(blocks: DocsBlock[]): TocItem[] {
  return blocks.flatMap((b): TocItem[] => (b.type === "h2" ? [{ id: b.id, text: b.text, level: 2 as const }] : b.type === "h3" ? [{ id: b.id, text: b.text, level: 3 as const }] : []));
}

/** Up to three other pages: same section first, then the rest, in sidebar order. */
export function suggested(tree: DocsTree, page: DocsPage, max = 3): DocsPage[] {
  const others = allPages(tree).filter((p) => p.slug !== page.slug);
  return [...others.filter((p) => p.section === page.section), ...others.filter((p) => p.section !== page.section)].slice(0, max);
}

/** "Copy page": the page as plain Markdown. TODO notes stay visible as TODO. */
export function pageMarkdown(page: DocsPage): string {
  const out = [`# ${page.title}`, "", page.summary, ""];
  for (const b of page.blocks) {
    if (b.type === "h2") out.push(`## ${b.text}`, "");
    else if (b.type === "h3") out.push(`### ${b.text}`, "");
    else if (b.type === "p") out.push(b.text, "");
    else if (b.type === "ul") out.push(...b.items.map((i) => `- ${i}`), "");
    else if (b.type === "todo") out.push(`> TODO: ${b.text}`, "");
  }
  return out.join("\n").trimEnd() + "\n";
}
