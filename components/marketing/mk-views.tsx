// M1, M3, M4, M5 page bodies. Server-rendered; motion and interaction live in
// small client islands (mk-hooks, mk-mock, mk-client, hero-glow).

import type { ReactNode } from "react";
import { ArrowRight, Check, Info } from "lucide-react";
import Link from "@/components/nav-link";
import { siteCopy } from "@/lib/copy";
import { products } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";
import { LANGUAGES_URL } from "@/lib/footer-links";
import { CHANGELOG } from "@/lib/marketing/changelog";
import { MK_UI, heroCopy } from "@/lib/marketing/copy";
import { MK_PAGES } from "@/lib/marketing/page-labels";
import type { MkMedia, MkProductPage } from "@/lib/marketing/pages";
import type { SiteLocale } from "@/lib/locale";
import { ContactLeadForm } from "@/components/contact-lead-form";
import { LegalPolicy } from "@/components/legal-content";
import type { PolicyType } from "@/lib/legal/policies";
import { showTodos } from "@/lib/docs/todos.mjs";
import { GlowCard, Reveal } from "./mk-hooks";
import { ProductMock } from "./mk-mock";
import { BillingPlans, StickyContents, StoryCard, ThemedHeroGlow } from "./mk-client";

const isExt = (h: string) => /^https?:/.test(h);

function Btn({ href, children, ghost = false, ext, locale }: { href: string; children: ReactNode; ghost?: boolean; ext?: boolean; locale: SiteLocale }) {
  const cls = `mk-btn ${ghost ? "mk-btn-ghost" : "mk-btn-primary"}`;
  if (ext ?? isExt(href)) return <a className={cls} href={href} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only">{MK_UI[locale].opensNewTab}</span></a>;
  return <Link className={cls} href={href}>{children}</Link>;
}

/** TODO notes show only in `npm run dev`; in production and tests they render nothing. */
function Todo({ locale, children }: { locale: SiteLocale; children: ReactNode }) {
  if (!showTodos()) return null;
  return <p className="mk-todo"><Info size={16} aria-hidden="true" /><span><strong>{MK_UI[locale].todo}</strong> {children}</span></p>;
}

export function PageHero({ eyebrow, title, subtitle, children }: { eyebrow: string; title: readonly [string, string] | [string, string]; subtitle?: string; children?: ReactNode }) {
  return (
    <section className="mk-hero mk-wrap">
      <span className="mk-eyebrow">{eyebrow}</span>
      <h1 className="mk-h1">{title[0]}{title[1] && <><br />{title[1]}</>}</h1>
      {subtitle && <p className="mk-lede">{subtitle}</p>}
      {children}
    </section>
  );
}

/* ---------- M1 home ---------- */

export function MkHome({ locale }: { locale: SiteLocale }) {
  const t = MK_UI[locale];
  const hero = heroCopy(locale);
  const ar = locale === "ar";
  const items = products.map((p) => ({ name: ar ? p.arabicName : p.name, task: ar ? p.arabicTask : p.task }));
  return (
    <>
      <section className="mk-home-hero">
        <div className="mk-wrap">
          <span className="mk-eyebrow">{hero.kicker}</span>
          <h1 className="mk-h-hero">{hero.line1}<br />{hero.line2}</h1>
          <p className="mk-lede">{hero.intro}</p>
          <div className="mk-actions">
            <Btn href="/guide" locale={locale}>{t.start}</Btn>
            <Btn href="#mk-products" ghost locale={locale}>{t.explore}</Btn>
          </div>
        </div>
        <div className="mk-wrap mk-hero-visual">
          <ThemedHeroGlow label={ar ? "شعار يوزام" : "USAM logo"} />
          <ProductMock t={{ mockTitle: t.mockTitle, mockTyped: t.mockTyped, mockStatus: t.mockStatus, mockResult: t.mockResult }} products={items} />
        </div>
      </section>

      <div id="mk-products">
        {products.map((p, i) => (
          <Reveal as="section" key={p.id} className={`mk-feature mk-wrap${i % 2 ? " is-flip" : ""}`}>
            <div className="mk-feature-copy">
              <span className="mk-eyebrow">{ar ? p.arabicName : p.name}</span>
              <h2>{ar ? p.arabicTitle : p.title}</h2>
              <p className="mk-muted">{ar ? p.arabicDescription : p.description}</p>
              <ul className="mk-ticks">{(ar ? p.arabicFeatures : p.features).map((f) => <li key={f}><Check size={14} aria-hidden="true" />{f}</li>)}</ul>
              <Link className="mk-text-link" href={`/preview/${p.id}`}>{t.learnMore}<ArrowRight size={14} aria-hidden="true" className="mk-flip-rtl" /></Link>
            </div>
            <GlowCard className="mk-feature-media" aria-hidden="true">
              <FeaturesDemo items={ar ? p.arabicFeatures : p.features} />
            </GlowCard>
          </Reveal>
        ))}
      </div>

      <Reveal as="section" className="mk-section mk-wrap">
        <div className="mk-row-head"><h2>{t.changelogTitle}</h2><Link className="mk-text-link" href="/preview/changelog">{t.changelogLink}<ArrowRight size={14} aria-hidden="true" className="mk-flip-rtl" /></Link></div>
        <div className="mk-grid-3">
          {CHANGELOG.slice(0, 3).map((c) => (
            <GlowCard key={c.pr} as="article">
              <time dateTime={c.date} className="mk-muted mk-small">{c.date}</time>
              <h3>{c[locale].title}</h3>
              <p className="mk-muted">{c[locale].body}</p>
            </GlowCard>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" className="mk-cta mk-wrap">
        <h2>{t.finalTitle}</h2>
        <p className="mk-muted">{t.finalBody}</p>
        <div className="mk-actions"><Btn href="/guide" locale={locale}>{t.finalCta}</Btn><Btn href={LANGUAGES_URL} ghost locale={locale}>{siteCopy[locale].footer.languagesName}</Btn></div>
      </Reveal>
    </>
  );
}

/* ---------- M3 product page template ---------- */

function FeaturesDemo({ items }: { items: readonly string[] }) {
  return <ul className="mk-demo-chips">{items.map((x, i) => <li key={x} style={{ ["--i" as string]: i }}><span className="mk-chip-dot" />{x}</li>)}</ul>;
}

/** A TODO media slot counts as no media outside `npm run dev`. */
function realMedia(media?: MkMedia): MkMedia | undefined {
  return media?.kind === "todo" && !showTodos() ? undefined : media;
}

function ComingSoon({ locale }: { locale: SiteLocale }) {
  return <section className="mk-wrap mk-section-tight"><p className="mk-coming-soon">{MK_UI[locale].comingSoon}</p></section>;
}

function Media({ media: raw, locale }: { media?: MkMedia; locale: SiteLocale }) {
  const media = realMedia(raw);
  if (!media) return null;
  if (media.kind === "todo") return <div className="mk-feature-media mk-card"><Todo locale={locale}>{media.note}</Todo></div>;
  if (media.kind === "video") {
    return (
      <figure className="mk-feature-media mk-card">
        <video src={media.src} poster={media.poster} muted loop autoPlay playsInline disablePictureInPicture preload="none" aria-label={media.caption} />
      </figure>
    );
  }
  return (
    <GlowCard className="mk-feature-media" aria-hidden="true">
      {media.demo === "steps" ? <ol className="mk-demo-steps">{media.items.map((x) => <li key={x}>{x}</li>)}</ol> : <FeaturesDemo items={media.items} />}
    </GlowCard>
  );
}

export function ProductPageView({ page, locale }: { page: MkProductPage; locale: SiteLocale }) {
  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={page.title} subtitle={page.subtitle}>
        <div className="mk-actions">
          <Btn href={page.primary.href} ext={page.primary.external} locale={locale}>{page.primary.label}</Btn>
          <Btn href={page.secondary.href} ghost locale={locale}>{page.secondary.label}</Btn>
        </div>
      </PageHero>
      <div className="mk-wrap mk-hero-media"><Media media={page.media} locale={locale} /></div>
      {page.sections.map((s, i) => (
        <Reveal as="section" key={s.title} className={`mk-feature mk-wrap${i % 2 ? " is-flip" : ""}${realMedia(s.media) ? "" : " no-media"}`}>
          <div className="mk-feature-copy">
            <h2>{s.title}</h2>
            <p className="mk-muted">{s.body}</p>
            {s.bullets && <ul className="mk-ticks">{s.bullets.map((b) => <li key={b}><Check size={14} aria-hidden="true" />{b}</li>)}</ul>}
          </div>
          <Media media={s.media} locale={locale} />
        </Reveal>
      ))}
    </>
  );
}

/* ---------- M4 pricing, customers, changelog ---------- */

export function PricingView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].pricing;
  const ar = locale === "ar";
  const c = siteCopy[locale];
  const features = [...new Set(products.flatMap((p) => (ar ? p.arabicFeatures : p.features)))];
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} subtitle={c.routes.pricing.intro} />
      <section className="mk-wrap mk-section-tight">
        <BillingPlans
          labels={{ monthly: L.monthly, yearly: L.yearly, period: L.period, open: L.open, opensNewTab: MK_UI[locale].opensNewTab, ...(showTodos() ? { todo: MK_UI[locale].todo, priceMonthly: L.priceTodo(L.monthly), priceYearly: L.priceTodo(L.yearly) } : {}) }}
          plans={products.map((p) => ({ id: p.id, name: ar ? p.arabicName : p.name, task: ar ? p.arabicTask : p.task, features: ar ? p.arabicFeatures : p.features, href: handoffUrl(p.id, { lang: locale }) }))}
        />
      </section>
      <section className="mk-wrap mk-section">
        <h2>{L.compare}</h2>
        {/* A scrolling region must be reachable by keyboard (axe scrollable-region-focusable). */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div className="mk-table-wrap" tabIndex={0} role="region" aria-label={L.compare}>
          <table className="mk-table">
            <thead><tr><th scope="col">{L.feature}</th>{products.map((p) => <th scope="col" key={p.id}>{ar ? p.arabicName : p.name}</th>)}</tr></thead>
            <tbody>
              {features.map((f) => (
                <tr key={f}><th scope="row">{f}</th>{products.map((p) => { const has = (ar ? p.arabicFeatures : p.features).includes(f); return <td key={p.id}>{has ? <Check size={16} aria-label={ar ? "متاح" : "Included"} /> : <span aria-label={ar ? "غير مذكور" : "Not listed"}>–</span>}</td>; })}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="mk-wrap mk-section">
        <h2>{L.faq}</h2>
        <div className="mk-faq">
          {[...(c.page.sections.pricing ?? []), ...c.page.faq].map((q) => (
            <details key={q.title}><summary>{q.title}</summary><p className="mk-muted">{q.body}</p></details>
          ))}
        </div>
      </section>
    </>
  );
}

export function CustomersView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].customers;
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} subtitle={L.intro} />
      {/* Every story is still a placeholder: visitors see only "Coming soon". */}
      {!showTodos() ? <ComingSoon locale={locale} /> : <section className="mk-wrap mk-section-tight">
        <div className="mk-grid-3">{[1, 2, 3].map((n) => <StoryCard key={n} title={`${L.storyTitle} ${n}`} body={L.storyBody} todo={L.storyTodo} />)}</div>
        <p><Link className="mk-text-link" href="/preview/customers/story">{L.template}<ArrowRight size={14} aria-hidden="true" className="mk-flip-rtl" /></Link></p>
      </section>}
    </>
  );
}

export function StoryView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].story;
  if (!showTodos()) return <><PageHero eyebrow={L.eyebrow} title={[MK_UI[locale].comingSoon, ""]} /></>;
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} />
      <article className="mk-prose mk-wrap">
        <Todo locale={locale}>{L.todo}</Todo>
        <div className="mk-stats">{L.stats.map((s) => <div key={s}><b>—</b><span>{s}</span></div>)}</div>
        <blockquote className="mk-pullquote">{L.quote}</blockquote>
      </article>
    </>
  );
}

export function ChangelogView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].changelog;
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} subtitle={L.intro} />
      <ol className="mk-wrap mk-changelog">
        {CHANGELOG.map((c) => (
          <Reveal as="li" key={c.pr}>
            <time dateTime={c.date}>{c.date}</time>
            <div>
              <h2>{c[locale].title}</h2>
              <p className="mk-muted">{c[locale].body}</p>
              <p className="mk-small mk-muted">{L.pr(c.pr)}</p>
              <Todo locale={locale}>{L.mediaTodo}</Todo>
            </div>
          </Reveal>
        ))}
      </ol>
    </>
  );
}

/* ---------- M5 company, legal and utility ---------- */

export function AboutView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].about;
  const c = siteCopy[locale];
  const r = c.routes.about;
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={[r.title, ""]} subtitle={r.intro} />
      <section className="mk-wrap mk-section-tight">
        <h2>{L.mission}</h2>
        <div className="mk-grid-3">{(c.page.sections.about ?? []).map((s) => <GlowCard key={s.title} as="article"><h3>{s.title}</h3><p className="mk-muted">{s.body}</p></GlowCard>)}</div>
      </section>
      {/* Team and backers are TODO only: the sections exist in dev, and are left out for visitors. */}
      {showTodos() && <section className="mk-wrap mk-section-tight"><h2>{L.team}</h2><Todo locale={locale}>{L.teamTodo}</Todo></section>}
      {showTodos() && <section className="mk-wrap mk-section-tight"><h2>{L.backers}</h2><Todo locale={locale}>{L.backersTodo}</Todo></section>}
    </>
  );
}

export function CareersView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].careers;
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} />
      {!showTodos() ? <ComingSoon locale={locale} /> : <section className="mk-wrap mk-section-tight">
        <h2>{L.roles}</h2>
        <ul className="mk-roles"><li className="mk-muted">{L.none}</li></ul>
        <Todo locale={locale}>{L.todo}</Todo>
      </section>}
    </>
  );
}

export function MethodView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].method;
  const c = siteCopy[locale];
  const chapters = (["how-it-works", "guide", "trust"] as const).map((k) => ({ id: `m-${k}`, title: c.routes[k].title, intro: c.routes[k].intro, sections: c.page.sections[k] ?? [] }));
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} />
      <div className="mk-wrap mk-method">
        <StickyContents items={chapters.map((x) => ({ id: x.id, title: x.title }))} label={L.contents} />
        <article className="mk-prose">
          {chapters.map((ch) => (
            <section key={ch.id} id={ch.id} aria-labelledby={`${ch.id}-h`}>
              <h2 id={`${ch.id}-h`}>{ch.title}</h2>
              <p>{ch.intro}</p>
              {ch.sections.map((s) => <div key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
            </section>
          ))}
        </article>
      </div>
    </>
  );
}

export function SecurityView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].security;
  const c = siteCopy[locale];
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} subtitle={c.routes.trust.intro} />
      <section className="mk-wrap mk-section-tight">
        <div className="mk-grid-3">{(c.page.sections.trust ?? []).slice(0, 3).map((s) => <GlowCard key={s.title} as="article"><h2 className="mk-h3">{s.title}</h2><p className="mk-muted">{s.body}</p></GlowCard>)}</div>
        <div className="mk-actions"><Btn href="/trust" ghost locale={locale}>{L.more}</Btn><Btn href="/privacy" ghost locale={locale}>{L.privacy}</Btn></div>
      </section>
    </>
  );
}

export function ContactView({ locale }: { locale: SiteLocale }) {
  const L = MK_PAGES[locale].contact;
  return (
    <>
      <PageHero eyebrow={L.eyebrow} title={L.title} subtitle={siteCopy[locale].routes.contact.intro} />
      <section className="mk-wrap mk-section-tight mk-contact"><ContactLeadForm locale={locale} /></section>
    </>
  );
}

export function LegalView({ locale, type, title, scope }: { locale: SiteLocale; type: PolicyType; title: string; scope: string }) {
  // The real policy component, so admin-published versions still apply; shown in a 624px column with no animation.
  return (
    <>
      <PageHero eyebrow={MK_PAGES[locale].legal.eyebrow} title={[title, ""]} subtitle={scope} />
      <div className="mk-wrap mk-legal"><div className="mk-prose"><LegalPolicy type={type} locale={locale} /></div></div>
    </>
  );
}
