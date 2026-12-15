// Docs portal data model. Pages are MDX files under content/docs/<lang>/<section>/<page>.mdx;
// scripts/build-docs.mjs turns them into lib/docs/generated/docs.json, which the
// site reads. The production runtime has no file system, so nothing is parsed on a request.

export type DocsLocale = "en" | "ar";

/** Lucide icon names the shell knows how to draw (components/docs/docs-icons.tsx). */
export type DocsIcon = "rocket" | "book" | "briefcase" | "blocks" | "baby" | "languages" | "bot" | "card" | "shield" | "building" | "life-buoy" | "compass" | "users";

export type DocsInline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "strong"; c: DocsInline[] }
  | { t: "em"; c: DocsInline[] }
  | { t: "link"; href: string; c: DocsInline[] };

export type DocsCard = { t: "card"; title: string; href: string; icon: string; c: DocsInline[] };
export type DocsStep = { t: "step"; title: string; c: DocsNode[] };
export type DocsTab = { t: "tab"; label: string; c: DocsNode[] };

export type DocsNode =
  | { t: "h2" | "h3"; id: string; c: DocsInline[] }
  | { t: "p"; c: DocsInline[] }
  | { t: "ul" | "ol"; items: DocsInline[][] }
  | { t: "code"; lang: string; code: string; html: string }
  | { t: "quote"; c: DocsNode[] }
  | { t: "callout"; kind: "note" | "tip" | "warning"; c: DocsNode[] }
  | { t: "todo"; c: DocsInline[] }
  | { t: "steps"; items: DocsStep[] }
  | { t: "tabs"; items: DocsTab[] }
  | { t: "cards"; items: DocsCard[] }
  | DocsCard
  | DocsStep
  | DocsTab
  | { t: "video"; src: string; poster: string; caption: string }
  | { t: "image"; src: string; alt: string; caption: string; width: number | null; height: number | null }
  | { t: "contact"; field: "email" | "address" };

export type TocItem = { id: string; text: string; level: 2 | 3 };

export type DocsPage = {
  /** URL path under /docs, e.g. "getting-started/what-is-usam". */
  slug: string;
  section: string;
  title: string;
  summary: string;
  icon: DocsIcon;
  order: number;
  /** Optional parent page in the same section; the sidebar draws this page under it. */
  parent: string | null;
  updated: string | null;
  /** "Copy page": the page as plain Markdown. */
  markdown: string;
  /** "Edit this page" link (GitHub). */
  editUrl: string;
  toc: TocItem[];
  body: DocsNode[];
};

export type DocsSection = { id: string; title: string; icon: DocsIcon; order: number };

export type DocsTree = { sections: (DocsSection & { pages: DocsPage[] })[] };

/** What the client sidebar needs: no page bodies, so every page ships a small payload. */
export type DocsNavPage = Pick<DocsPage, "slug" | "title" | "icon" | "parent">;
export type DocsNavTree = { sections: (DocsSection & { pages: DocsNavPage[] })[] };
