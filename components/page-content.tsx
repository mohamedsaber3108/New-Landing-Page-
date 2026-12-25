"use client";
import Link from "./nav-link";
import { ConnectedJourney, GuideBox } from "./research-landing";
import { products, routes } from "@/data/products";
import { ContactLeadForm } from "./contact-lead-form";
import { ContactInfo } from "./contact-info";
import { ExploreSearch } from "./explore-search";
import { EnquiryForm } from "./enquiry-form";
import { LegalCenter, LegalPolicy } from "./legal-content";
import { POLICY_TYPES, type PolicyType } from "@/lib/legal/policies";
import { siteCopy } from "@/lib/copy";
import { handoffUrl } from "@/lib/handoff";
import { patchProduct, type PublicOverrides } from "@/lib/content/apply";
import { StatusHelp } from "./status-help";
import { FreeTools } from "./tools/free-tools";
import { ProductFacts } from "./product-facts";
import { PackageCards } from "./package-cards";
import { PublicPlans, type PlansStart } from "./pricing/public-plans";
import { EcosystemTable, NextSteps, RichSections } from "./rich-page";
import { isRich } from "@/lib/copy/rich";

const LEGAL_SLUGS = new Set<string>(POLICY_TYPES);

type Locale = "en" | "ar";
// All visible copy lives in lib/copy/en.ts and lib/copy/ar.ts (one typed shape).

export function SiteDirectory({locale}:{locale:Locale}) {
 const p = siteCopy[locale].page;
 return <nav className="site-directory section-shell" aria-label={p.directoryAria}><h2>{p.directoryHeading}</h2><div>{Object.keys(routes).map((slug)=><Link key={slug} href={"/"+slug}>{p.directoryLabels[slug]}</Link>)}</div></nav>;
}
/**
 * Human-readable sitemap (instruction §4/§15 + screenshot "Sitemap"): a grouped
 * directory of every internal page, distinct from the machine sitemap.xml at
 * /sitemap.xml. Links use the plain-anchor Link so they work without JS.
 */
function HumanSitemap({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const s = siteCopy[locale].page.sitemap;
  return (
    <nav className="human-sitemap" aria-label={s.aria}>
      <div className="human-sitemap-grid">
        {s.groups.map((g, gi) => (
          <section key={gi}>
            <h2>{g.title}</h2>
            <ul>
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section>
          <h2>{s.platforms}</h2>
          <ul>
            {products.map((p) => (
              <li key={p.id}>
                <a href={handoffUrl(p.id, { lang: locale })} target="_blank" rel="noreferrer">
                  {ar ? p.arabicName : p.name} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="human-sitemap-note">
        {s.note}
      </p>
    </nav>
  );
}

export function PageContent({slug,locale,onGuide,faq,overrides,plans}:{plans?:PlansStart|null;slug:string;locale:Locale;onGuide:()=>void;faq?:{title:string;body:string}[];overrides?:PublicOverrides}) {
 const ar=locale==="ar";
 const c = siteCopy[locale].page;
 if (["tools","start","try","offer-check","price-my-work","finish-date","templates","job-or-independent"].includes(slug)) return <FreeTools locale={locale} slug={slug} />;
 // Legal Center + policy pages render their own structured content (ToC,
 // anchored sections, embedded cookie settings / privacy-request form) and must
 // NOT show the product grid or guide CTA.
 if (slug==="legal") return <div className="page-details"><LegalCenter locale={locale}/></div>;
 if (LEGAL_SLUGS.has(slug)) return <div className="page-details"><LegalPolicy type={slug as PolicyType} locale={locale}/></div>;
 if (slug==="sitemap") return <div className="page-details"><HumanSitemap locale={locale}/></div>;
 const faqItems=faq??c.faq;
 // The four headings apply while the FAQ has the built-in number of questions; an older published list shows as one group.
 const faqGroups=faqItems.length===c.faqGroups.reduce((n,g)=>n+g.count,0)?c.faqGroups:[{title:"",count:faqItems.length}];
 const faqStart=(gi:number)=>faqGroups.slice(0,gi).reduce((n,g)=>n+g.count,0);
 return <div className="page-details">
 {slug==="guide"&&<section className="guide-page" aria-label={c.guideBoxLabel}><GuideBox locale={locale} fieldId="usam-goal-page"/></section>}
 {slug==="faq"&&<div className="faq-list">{faqGroups.map((g,gi)=><section key={gi}>{g.title&&<h2>{g.title}</h2>}{faqItems.slice(faqStart(gi),faqStart(gi)+g.count).map((q,i)=><details key={i}><summary>{q.title}</summary><p>{q.body}</p></details>)}</section>)}</div>}
 {isRich(slug)?<RichSections slug={slug} locale={locale} published={overrides?.pages?.[slug]?.[locale]}/>:!plans&&c.sections[slug]&&<div className="editorial-sections">{c.sections[slug].map((s,i)=><article key={i}><span>{String(i+1).padStart(2,"0")}</span><h2>{s.title}</h2><p>{s.body}</p></article>)}</div>}
 {(slug==="for-enterprises"||slug==="government")&&<p className="enquiry-cta"><a className="primary-button" href="#enquiry-form">{slug==="government"?c.governmentCta:c.enterpriseCta}</a></p>}
 {slug==="contact"&&<section className="contact-card" id="contact-details" aria-labelledby="contact-details-h"><h2 id="contact-details-h" className="contact-card-title">{c.contactCardTitle}</h2><p className="contact-card-note">{c.contactCardNote}</p><ContactInfo locale={locale} variant="page"/></section>}
 {slug==="contact"&&<ContactLeadForm locale={locale}/>}
 {slug==="ecosystem"&&<ConnectedJourney locale={locale}/>}
 {slug==="ecosystem"&&<EcosystemTable locale={locale} overrides={overrides}/>}
 {slug==="explore"&&<ExploreSearch locale={locale} onGuide={onGuide}/>}
 {slug==="status"&&<StatusHelp locale={locale}/>}
 {/* One card per product; each opens that product's own pricing page. */}
 {slug==="pricing"&&(plans?<PublicPlans first={plans} locale={locale}/>:<PackageCards locale={locale}/>)}
 {slug==="pricing"&&<p className="enquiry-cta">{ar?<>تحتاج خطة مخصصة لفريقك أو مؤسستك؟ <Link href="/contact">تواصل معنا</Link> أو افتح <Link href="/for-enterprises">صفحة المؤسسات</Link>.</>:<>Need a custom plan for your team or institution? <Link href="/contact">Contact us</Link> or open the <Link href="/for-enterprises">enterprise page</Link>.</>}</p>}
 {/* The full product cards show here only (step 2.1); /ecosystem has the table. */}
 {slug==="explore"&&<section><h2>{c.chooseDestination}</h2><div className="page-product-grid">{products.map(p=>patchProduct(p,overrides)).map(p=><article key={p.id}><h3>{ar?p.arabicName:p.name}</h3><p>{ar?p.arabicDescription:p.description}</p><ul>{(ar?p.arabicFeatures:p.features).map(f=><li key={f}>{f}</li>)}</ul><ProductFacts product={p} locale={locale}/><a className="product-link" href={handoffUrl(p.id, { lang: locale, domain: p.domain })} target="_blank" rel="noreferrer">{ar?p.arabicCta:p.cta}</a></article>)}</div></section>}
 {slug==="for-enterprises"&&<div id="enquiry-form" className="enquiry-anchor"><EnquiryForm locale={locale} variant="enterprise"/></div>}
 {slug==="government"&&<div id="enquiry-form" className="enquiry-anchor"><EnquiryForm locale={locale} variant="government"/></div>}
 <NextSteps slug={slug} locale={locale} onGuide={onGuide} guideLabel={c.openGuide}/>
 </div>;
}
