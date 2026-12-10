// Docs home and article bodies. Server-rendered; only the table of contents
// is a client island.

import { Info } from "lucide-react";
import { DOCS_UI } from "@/lib/docs/ui";
import { allPages, suggested, tocOf } from "@/lib/docs/nav";
import type { DocsBlock, DocsLocale, DocsPage, DocsTree } from "@/lib/docs/types";
import Link from "@/components/nav-link";
import { DocsIconView } from "./docs-icons";
import { DocsToc } from "./docs-toc";

function Card({ page, tall = false }: { page: DocsPage; tall?: boolean }) {
  return (
    <Link href={`/docs/${page.slug}`} className={tall ? "docs-card docs-card-tall" : "docs-card"}>
      <span className="docs-card-icon"><DocsIconView name={page.icon} size={18} /></span>
      <span className="docs-card-text">
        <h3>{page.title}</h3>
        <span>{page.summary}</span>
      </span>
    </Link>
  );
}

export function DocsHome({ locale, tree }: { locale: DocsLocale; tree: DocsTree }) {
  const t = DOCS_UI[locale];
  const pages = allPages(tree);
  const popular = pages.filter((p) => !p.parent).slice(0, 4);
  const explore = pages.filter((p) => !popular.includes(p));
  return (
    <div className="docs-home">
      <h1>{t.homeTitle}</h1>
      <p className="docs-lede">{t.homeSubtitle}</p>
      <h2>{t.popular}</h2>
      <div className="docs-grid docs-grid-popular">{popular.map((p) => <Card key={p.slug} page={p} tall />)}</div>
      {explore.length > 0 && (
        <>
          <h2>{t.explore}</h2>
          <div className="docs-grid">{explore.map((p) => <Card key={p.slug} page={p} />)}</div>
        </>
      )}
    </div>
  );
}

function Block({ b }: { b: DocsBlock }) {
  switch (b.type) {
    case "h2":
      return <h2 id={b.id}><Link href={`#${b.id}`} className="docs-anchor">{b.text}</Link></h2>;
    case "h3":
      return <h3 id={b.id}><Link href={`#${b.id}`} className="docs-anchor">{b.text}</Link></h3>;
    case "p":
      return <p>{b.text}</p>;
    case "ul":
      return <ul>{b.items.map((i, k) => <li key={k}>{i}</li>)}</ul>;
    case "todo":
      return <p className="docs-todo"><Info size={16} aria-hidden="true" /><span>{b.text}</span></p>;
  }
}

export function DocsArticle({ locale, tree, page }: { locale: DocsLocale; tree: DocsTree; page: DocsPage }) {
  const t = DOCS_UI[locale];
  const more = suggested(tree, page);
  return (
    <div className="docs-article-layout">
      <article className="docs-article">
        <h1>{page.title}</h1>
        <p className="docs-lede">{page.summary}</p>
        {page.blocks.map((b, i) => <Block key={i} b={b} />)}
        {more.length > 0 && (
          <section className="docs-suggested" aria-labelledby="docs-suggested-title">
            <h2 id="docs-suggested-title">{t.suggested}</h2>
            <div className="docs-grid">{more.map((p) => <Card key={p.slug} page={p} />)}</div>
          </section>
        )}
      </article>
      <aside className="docs-toc-col">
        <DocsToc items={tocOf(page.blocks)} label={t.onThisPage} />
      </aside>
    </div>
  );
}
