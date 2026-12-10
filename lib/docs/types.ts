// Docs portal data model (D1 shell). D2 replaces the in-code sample pages with
// MDX files under content/docs/<lang>/<section>/<page>.mdx; the shell only
// depends on these types, so it does not change when the content source does.

export type DocsLocale = "en" | "ar";

/** Lucide icon names the shell knows how to draw (see components/docs/docs-icons.tsx). */
export type DocsIcon = "rocket" | "book" | "briefcase" | "blocks" | "baby" | "languages" | "bot" | "card" | "shield" | "building" | "life-buoy" | "compass";

export type DocsBlock =
  | { type: "p"; text: string }
  | { type: "h2"; id: string; text: string }
  | { type: "h3"; id: string; text: string }
  | { type: "ul"; items: string[] }
  /** A clearly marked gap the owner must fill. Rendered as a TODO note, never as a fact. */
  | { type: "todo"; text: string };

export type DocsPage = {
  /** URL path under /docs, e.g. "getting-started/what-is-usam". */
  slug: string;
  section: string;
  title: string;
  summary: string;
  icon: DocsIcon;
  order: number;
  /** Child pages are drawn under this page with a tree line. */
  parent?: string;
  blocks: DocsBlock[];
};

export type DocsSection = { id: string; title: string; order: number };

export type DocsTree = { sections: (DocsSection & { pages: DocsPage[] })[] };

export type TocItem = { id: string; text: string; level: 2 | 3 };
