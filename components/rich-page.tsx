// The longer inner pages, the "next step" block and the ecosystem table (landing upgrade, phase 2).
// Text lives in lib/copy/rich.ts. No state and no script: everything is in the first HTML.
import Link from "./nav-link";
import { products, type ProductId } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";
import { ecosystemHead, ecosystemTable, nextSteps, nextTitle, richView, type RichSlug, type RichValues, type RichView } from "@/lib/copy/rich";
import { patchProduct, type PublicOverrides } from "@/lib/content/apply";
import { MENU_UI } from "./nav-menu-data";

type Locale = "en" | "ar";
const nameOf = (id: ProductId, locale: Locale) => { const p = products.find((x) => x.id === id)!; return locale === "ar" ? p.arabicName : p.name; };

function ProductAnchor({ id, locale, goal = false, className = "product-link compact", children }: { id: ProductId; locale: Locale; goal?: boolean; className?: string; children?: React.ReactNode }) {
  return <a className={className} href={handoffUrl(id, { lang: locale, goal })} target="_blank" rel="noreferrer">{children ?? nameOf(id, locale)}<span className="sr-only">{MENU_UI[locale].opensNewTab}</span></a>;
}

/** First line is a paragraph, the other lines are a list. */
function Body({ text }: { text: string }) {
  const [first, ...rest] = text.split("\n").map((s) => s.trim()).filter(Boolean);
  return <><p>{first}</p>{rest.length > 0 && <ul>{rest.map((l, i) => <li key={i}>{l}</li>)}</ul>}</>;
}

/** Situation, three steps, then what to do today (the last line). */
function PathBody({ text }: { text: string }) {
  const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
  const steps = lines.slice(1, -1);
  return <><p>{lines[0]}</p>{steps.length > 0 && <ol>{steps.map((l, i) => <li key={i}>{l}</li>)}</ol>}{lines.length > 1 && <p className="rich-today"><strong>{lines[lines.length - 1]}</strong></p>}</>;
}

function Block({ block, locale, group }: { block: RichView; locale: Locale; group: string }) {
  const more = (link?: { href: string; label: string }) => link && <Link className="text-link" href={link.href}>{link.label}</Link>;
  if (block.kind === "paths" || block.kind === "questions")
    // <details name> keeps one open at a time in current browsers, with no script.
    return <div className="faq-list rich-details">{block.items.map((x, i) => <details key={x.id} name={group} open={block.kind === "paths" && i === 0}><summary>{x.title}</summary>{block.kind === "paths" ? <PathBody text={x.body} /> : <Body text={x.body} />}{x.products && <p className="rich-products">{x.products.map((id) => <ProductAnchor key={id} id={id} locale={locale} goal />)}</p>}{more(x.link)}</details>)}</div>;
  if (block.kind === "example")
    return <>{block.items.map((x) => <figure className="rich-example" key={x.id}><figcaption>{block.note}</figcaption><h3>{x.title}</h3><Body text={x.body} /></figure>)}</>;
  const Tag = block.kind === "steps" ? "ol" : "div";
  const items = block.items.map((x, i) => {
    const inner = <>{block.kind === "steps" && <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>}{block.heading ? <h3>{x.title}</h3> : <h2>{x.title}</h2>}<Body text={x.body} />{more(x.link)}</>;
    return block.kind === "steps" ? <li key={x.id}>{inner}</li> : <article key={x.id}>{inner}</article>;
  });
  return <Tag className={`editorial-sections rich-${block.kind}`}>{items}</Tag>;
}

export function RichSections({ slug, locale, published }: { slug: RichSlug; locale: Locale; published?: RichValues }) {
  return <>{richView(slug, locale, published).map((b, i) => (
    <section className="rich-block" key={i}>
      {b.heading && <h2>{b.heading}</h2>}
      {b.note && b.kind !== "example" && <p className="rich-note">{b.note}</p>}
      <Block block={b} locale={locale} group={`${slug}-${i}`} />
    </section>
  ))}</>;
}

export function EcosystemTable({ locale, overrides }: { locale: Locale; overrides?: PublicOverrides }) {
  const i = locale === "ar" ? 1 : 0;
  const h = ecosystemHead;
  return (
    <section className="rich-block">
      <h2 id="ecosystem-table-title">{h.title[i]}</h2>
      <table className="ecosystem-table" aria-labelledby="ecosystem-table-title">
        <thead><tr>{[h.product, h.when, h.leave, h.guide, h.with].map((c) => <th scope="col" key={c[0]}>{c[i]}</th>)}</tr></thead>
        <tbody>{products.map((base) => {
          const p = patchProduct(base, overrides);
          const r = ecosystemTable[p.id];
          return (
            <tr key={p.id}>
              <th scope="row"><a className="text-link" href={handoffUrl(p.id, { lang: locale, domain: p.domain })} target="_blank" rel="noreferrer">{nameOf(p.id, locale)}<span className="sr-only">{MENU_UI[locale].opensNewTab}</span></a></th>
              <td data-label={h.when[i]}>{r.when[i]}</td>
              <td data-label={h.leave[i]}>{r.leave[i]}</td>
              <td data-label={h.guide[i]}>{(r.guide ?? h.none)[i]}</td>
              <td data-label={h.with[i]}>{r.with.length ? r.with.map((id) => nameOf(id, locale)).join(locale === "ar" ? "، " : ", ") : h.none[i]}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </section>
  );
}

/** One main action and up to three related links. */
export function NextSteps({ slug, locale, onGuide, guideLabel }: { slug: string; locale: Locale; onGuide: () => void; guideLabel: string }) {
  const n = nextSteps[slug];
  if (!n) return null;
  const i = locale === "ar" ? 1 : 0;
  const a = n.action;
  const product = "product" in a ? products.find((p) => p.id === a.product)! : null;
  return (
    <section className="page-help next-steps">
      <h2>{nextTitle[i]}</h2>
      {"guide" in a ? <button className="primary-button" onClick={onGuide}>{guideLabel}</button>
        : product ? <ProductAnchor id={product.id} locale={locale} goal className="primary-button">{locale === "ar" ? product.arabicCta : product.cta}</ProductAnchor>
        : "href" in a ? <a className="primary-button" href={a.href}>{a.label[i]}</a> : null}
      <ul>{n.links.map((l) => <li key={l.href}><Link className="text-link" href={l.href}>{l.label[i]}</Link><span>{l.note[i]}</span></li>)}</ul>
    </section>
  );
}
