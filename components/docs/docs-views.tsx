// Docs home and article bodies. Server-rendered; tabs, video, the table of
// contents, feedback buttons and code copy are small client islands.

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Info, Lightbulb, PencilLine, TriangleAlert } from "lucide-react";
import Link from "@/components/nav-link";
import { DOCS_UI, type DocsLabels } from "@/lib/docs/ui";
import { POPULAR_SECTIONS, prevNext, suggested } from "@/lib/docs/nav";
import { SITE_CONTACT, mailtoHref } from "@/lib/site-contact";
import type { DocsIcon, DocsInline, DocsLocale, DocsNode, DocsPage, DocsTree } from "@/lib/docs/types";
import { visibleBody } from "@/lib/docs/todos.mjs";
import { DocsIconView } from "./docs-icons";
import { DocsToc } from "./docs-toc";
import { DocsCodeCopy, DocsHelpful, DocsTabs, DocsVideo } from "./docs-islands";

const ICONS = new Set<DocsIcon>(["rocket", "book", "briefcase", "blocks", "baby", "languages", "bot", "card", "shield", "building", "life-buoy", "compass", "users"]);
const icon = (name: string): DocsIcon => (ICONS.has(name as DocsIcon) ? (name as DocsIcon) : "book");
const isExternal = (href: string) => /^https?:\/\//.test(href);

function A({ href, children, t, className }: { href: string; children: ReactNode; t: DocsLabels; className?: string }) {
  if (isExternal(href))
    return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}<span className="sr-only">{t.opensNewTab}</span></a>;
  if (href.startsWith("mailto:")) return <a href={href} className={className}>{children}</a>;
  return <Link href={href} className={className}>{children}</Link>;
}

function Inline({ c, t }: { c: DocsInline[]; t: DocsLabels }) {
  return <>{c.map((n, i) => {
    if (n.t === "text") return <span key={i}>{n.v}</span>;
    if (n.t === "code") return <code key={i}>{n.v}</code>;
    if (n.t === "strong") return <strong key={i}><Inline c={n.c} t={t} /></strong>;
    if (n.t === "em") return <em key={i}><Inline c={n.c} t={t} /></em>;
    return <A key={i} href={n.href} t={t} className="docs-link"><Inline c={n.c} t={t} /></A>;
  })}</>;
}

const CALLOUT_ICON = { note: Info, tip: Lightbulb, warning: TriangleAlert };

export function DocsBody({ nodes, t, locale }: { nodes: DocsNode[]; t: DocsLabels; locale: DocsLocale }): ReactNode {
  return nodes.map((b, i) => {
    switch (b.t) {
      case "h2":
      case "h3": {
        const H = b.t;
        return <H key={i} id={b.id}><a href={`#${b.id}`} className="docs-anchor"><Inline c={b.c} t={t} /></a></H>;
      }
      case "p":
        return <p key={i}><Inline c={b.c} t={t} /></p>;
      case "ul":
        return <ul key={i}>{b.items.map((it, k) => <li key={k}><Inline c={it} t={t} /></li>)}</ul>;
      case "ol":
        return <ol key={i}>{b.items.map((it, k) => <li key={k}><Inline c={it} t={t} /></li>)}</ol>;
      case "quote":
        return <blockquote key={i}><DocsBody nodes={b.c} t={t} locale={locale} /></blockquote>;
      case "code":
        // Highlighted at build time by Shiki from our own content; no user input reaches this HTML.
        return <div key={i} className="docs-code" dir="ltr"><DocsCodeCopy code={b.code} label={t.copyCode} /><div dangerouslySetInnerHTML={{ __html: b.html }} /></div>;
      case "callout": {
        const I = CALLOUT_ICON[b.kind];
        return <aside key={i} className={`docs-callout is-${b.kind}`} aria-label={t[b.kind]}><I size={16} aria-hidden="true" /><div><DocsBody nodes={b.c} t={t} locale={locale} /></div></aside>;
      }
      case "todo":
        return <p key={i} className="docs-todo"><Info size={16} aria-hidden="true" /><span><strong>{t.todo}</strong> <Inline c={b.c} t={t} /></span></p>;
      case "steps":
        return <ol key={i} className="docs-steps">{b.items.map((s, k) => <li key={k}><p className="docs-step-title">{s.title}</p><DocsBody nodes={s.c} t={t} locale={locale} /></li>)}</ol>;
      case "tabs":
        return <DocsTabs key={i} labels={b.items.map((x) => x.label)} panels={b.items.map((x, k) => <DocsBody key={k} nodes={x.c} t={t} locale={locale} />)} />;
      case "cards":
        return <div key={i} className="docs-grid">{b.items.map((c, k) => (
          <A key={k} href={c.href} t={t} className="docs-card">
            <span className="docs-card-icon"><DocsIconView name={icon(c.icon)} size={18} /></span>
            <span className="docs-card-text"><span className="docs-card-title">{c.title}</span><span><Inline c={c.c} t={t} /></span></span>
          </A>
        ))}</div>;
      case "video":
        return <DocsVideo key={i} src={b.src} poster={b.poster} caption={b.caption} />;
      case "image":
        return (
          <figure key={i} className="docs-media">
            {/* eslint-disable-next-line @next/next/no-img-element -- static docs image; width and height prevent layout shift */}
            <img src={b.src} alt={b.alt} width={b.width ?? undefined} height={b.height ?? undefined} loading="lazy" decoding="async" />
            {b.caption && <figcaption>{b.caption}</figcaption>}
          </figure>
        );
      case "contact":
        return b.field === "email"
          ? <p key={i}><a href={mailtoHref} className="docs-link" dir="ltr">{SITE_CONTACT.email}</a></p>
          : <p key={i}>{SITE_CONTACT.address[locale]}</p>;
      default:
        return null;
    }
  });
}

function Card({ href, title, text, name, tall = false }: { href: string; title: string; text: string; name: DocsIcon; tall?: boolean }) {
  return (
    <Link href={href} className={tall ? "docs-card docs-card-tall" : "docs-card"}>
      <span className="docs-card-icon"><DocsIconView name={name} size={18} /></span>
      <span className="docs-card-text"><span className="docs-card-title">{title}</span><span>{text}</span></span>
    </Link>
  );
}

export function DocsHome({ locale, tree }: { locale: DocsLocale; tree: DocsTree }) {
  const t = DOCS_UI[locale];
  const first = (id: string) => tree.sections.find((s) => s.id === id)?.pages.find((p) => !p.parent);
  const popular = POPULAR_SECTIONS.map((id) => tree.sections.find((s) => s.id === id)).filter((s) => !!s && !!first(s.id));
  const explore = tree.sections.filter((s) => !POPULAR_SECTIONS.includes(s.id) && first(s.id));
  return (
    <div className="docs-home">
      <h1>{t.homeTitle}</h1>
      <p className="docs-lede">{t.homeSubtitle}</p>
      <h2>{t.popular}</h2>
      <div className="docs-grid docs-grid-popular">
        {popular.map((s) => { const p = first(s!.id)!; return <Card key={s!.id} href={`/docs/${p.slug}`} title={s!.title} text={p.summary} name={s!.icon} tall />; })}
      </div>
      <h2>{t.explore}</h2>
      <div className="docs-grid">
        {/* One line per section: the titles of its pages. */}
        {explore.map((s) => { const p = first(s.id)!; return <Card key={s.id} href={`/docs/${p.slug}`} title={s.title} text={s.pages.map((x) => x.title).join(locale === "ar" ? "، " : ", ")} name={s.icon} />; })}
      </div>
    </div>
  );
}

export function DocsArticle({ locale, tree, page }: { locale: DocsLocale; tree: DocsTree; page: DocsPage }) {
  const t = DOCS_UI[locale];
  const more = suggested(tree, page);
  const { prev, next } = prevNext(tree, page);
  const Back = locale === "ar" ? ArrowRight : ArrowLeft;
  const Fwd = locale === "ar" ? ArrowLeft : ArrowRight;
  // TODO notes show only in `npm run dev`; elsewhere they and the sections they empty are left out.
  const body = visibleBody(page.body) as DocsNode[];
  if (body.length === 0) {
    return (
      <div className="docs-article-layout">
        <article className="docs-article"><h1>{page.title}</h1><p className="docs-coming-soon">{page.summary}</p></article>
      </div>
    );
  }
  const ids = new Set(body.filter((b) => b.t === "h2" || b.t === "h3").map((b) => (b as { id: string }).id));
  const toc = page.toc.filter((h) => ids.has(h.id));
  return (
    <div className="docs-article-layout">
      <article className="docs-article">
        <h1>{page.title}</h1>
        <p className="docs-lede">{page.summary}</p>
        <DocsBody nodes={body} t={t} locale={locale} />
        <div className="docs-page-foot">
          <DocsHelpful contentId={`docs:${page.slug}`} locale={locale} labels={{ helpful: t.helpful, yes: t.yes, no: t.no, thanks: t.thanks }} />
          <a href={page.editUrl} target="_blank" rel="noopener noreferrer" className="docs-edit"><PencilLine size={14} aria-hidden="true" />{t.editPage}<span className="sr-only">{t.opensNewTab}</span></a>
        </div>
        {(prev || next) && (
          <nav className="docs-prevnext" aria-label={`${t.previous} / ${t.next}`}>
            {prev ? <Link href={`/docs/${prev.slug}`} className="docs-pn is-prev"><span className="docs-pn-label"><Back size={14} aria-hidden="true" />{t.previous}</span><span className="docs-pn-title">{prev.title}</span></Link> : <span />}
            {next ? <Link href={`/docs/${next.slug}`} className="docs-pn is-next"><span className="docs-pn-label">{t.next}<Fwd size={14} aria-hidden="true" /></span><span className="docs-pn-title">{next.title}</span></Link> : <span />}
          </nav>
        )}
        {more.length > 0 && (
          <section className="docs-suggested" aria-labelledby="docs-suggested-title">
            <h2 id="docs-suggested-title">{t.suggested}</h2>
            <div className="docs-grid">{more.map((p) => <Card key={p.slug} href={`/docs/${p.slug}`} title={p.title} text={p.summary} name={p.icon} />)}</div>
          </section>
        )}
      </article>
      <aside className="docs-toc-col">
        <DocsToc items={toc} label={t.onThisPage} />
      </aside>
    </div>
  );
}
