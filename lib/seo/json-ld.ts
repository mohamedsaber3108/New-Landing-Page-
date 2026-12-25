// Structured data (JSON-LD) for search and AI answers. Plain objects, no runtime library.
// Every value comes from the site's own data: name, address, logo, social links, FAQ text.
import { SOCIAL_LINKS } from "@/lib/footer-links";
import type { PlansView } from "@/lib/pricing/view";
import { siteUrl } from "@/lib/site";

type Json = Record<string, unknown>;

export function organizationLd(): Json {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: "USAM",
    url: base,
    description: "USAM is an ecosystem of six products (Education, Career, Freelancing, Languages, Communities and Kids) that turns learning into skills, jobs and income.",
    logo: `${base}/brand/usam-logo.png`,
    sameAs: SOCIAL_LINKS.map((l) => l.href),
  };
}

export function websiteLd(): Json {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: "USAM",
    url: base,
    publisher: { "@id": `${base}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${base}/docs?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbLd(items: { name: string; path?: string }[]): Json {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, ...(it.path ? { item: `${base}${it.path}` } : {}) })),
  };
}

export function faqLd(items: { title: string; body: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((q) => ({ "@type": "Question", name: q.title, acceptedAnswer: { "@type": "Answer", text: q.body } })),
  };
}

/** JSON for a script tag: "<" is escaped so the text can never close the tag. */
export function ldString(data: Json): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Public prices only, in the currency the visitor is charged in. No ratings: we have none to show. */
export function plansLd(view: PlansView): Json[] {
  return view.products.filter((p) => p.plans.some((x) => x.price)).map((p) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    name: `USAM ${p.name}`,
    brand: { "@type": "Brand", name: "USAM" },
    offers: p.plans.filter((x) => x.price).map((x) => {
      const m = x.price!.month.chargedAs ?? x.price!.month;
      return { "@type": "Offer", name: x.name, price: String(m.amount), priceCurrency: m.currency, url: `${siteUrl()}/pricing?product=${p.id}` };
    }),
  }));
}
