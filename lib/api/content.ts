// Server-side content source for the public read endpoints (handoff C01/C02/C06/C08/C10).
//
// This exposes the content the Master site already owns (products, informational
// page copy, FAQs) through a stable server shape. It deliberately does NOT turn
// provisional legal copy into an approved policy. Product status is served by
// lib/status/product-status.ts.

import { products, routes, type Product } from "@/data/products";
import { normalizeSearch, synonymsFor, termIn, wordsOf } from "@/lib/search-synonyms";
import { siteCopy } from "@/lib/copy";
import { isRich, richView } from "@/lib/copy/rich";
import { allPages, docsTree } from "@/lib/docs/nav";

export type Locale = "en" | "ar";

/** Public product record (no secret config), handoff C02/C03. */
export function publicProducts() {
  return products.map((p: Product) => ({
    id: p.id,
    name: p.name,
    arabicName: p.arabicName,
    description: p.description,
    arabicDescription: p.arabicDescription,
    destination: p.domain,
    agent: p.agent ?? null,
    features: p.features,
    arabicFeatures: p.arabicFeatures,
    // Integration level is link-only until a verified adapter exists.
    integrationLevel: "link_only" as const,
    availability: "external" as const,
  }));
}

/**
 * Published informational page sections. Mirrors the bilingual copy rendered by
 * components/page-content.tsx. Marked as the Master's own canonical records;
 * these are editorial, not legal, claims.
 */
function pageSections(slug: string, locale: Locale): { title: string; body: string }[] {
  if (isRich(slug)) return richView(slug, locale).flatMap((b) => b.items.map(({ title, body }) => ({ title, body })));
  return siteCopy[locale].page.sections[slug] ?? [];
}

export function publicPage(slug: string, locale: Locale) {
  const route = routes[slug];
  if (!route) return null;
  const sections = pageSections(slug, locale);
  return {
    slug,
    locale,
    label: route.label,
    title: route.title,
    intro: route.intro,
    sections,
    // Content lives in source today; CMS versioning is a later phase.
    source: "static" as const,
  };
}

/** Published FAQ answers (handoff C06). */
const faqs = siteCopy.en.page.faq;

export function publicFaqs(locale: Locale) {
  return siteCopy[locale].page.faq.map((f, i) => ({ id: `faq-${i + 1}`, question: f.title, answer: f.body }));
}

/**
 * Legal documents (handoff C08 + Legal Implementation Pack). Content now comes
 * from the central source of truth in lib/legal/policies, resolved through the
 * admin publication store (lib/legal/store) so a reviewed/published version
 * overrides the built-in draft. The `approval` field stays honest: "draft"
 * until a human publishes it.
 */
import { POLICY_TYPES, type PolicyType } from "@/lib/legal/policies";
import { publicPolicyView } from "@/lib/legal/store";

// Backward-compatible alias: the original API accepted only these three. The
// full set is POLICY_TYPES. Both are exported so existing callers keep working.
export const LEGAL_TYPES = POLICY_TYPES;
export type LegalType = PolicyType;

export async function publicLegal(type: LegalType, locale: Locale) {
  // publicPolicyView returns the full policy content; a version/effective date
  // appears only for a published release. No draft/review framing is included.
  const policy = await publicPolicyView(type, locale);
  if (!policy) return null;
  return {
    type: policy.type,
    locale,
    title: policy.title,
    scope: policy.scope,
    appliesTo: policy.appliesTo,
    sections: policy.sections.map((s) => ({
      id: s.id,
      title: s.heading,
      body: s.body.join("\n\n"),
    })),
    // Expose only a boolean publication state — never the internal lifecycle
    // string ("draft"/"in_review"/…), which must not leak into public output.
    published: policy.published,
    version: policy.version,
    effectiveAt: policy.effectiveAt,
    updatedAt: policy.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Feedback id validation (handoff C07)
// ---------------------------------------------------------------------------

/** The set of content ids the public feedback endpoint will accept. */
export function knownContentIds(): Set<string> {
  const ids = new Set<string>();
  for (let i = 1; i <= faqs.length; i++) ids.add(`faq-${i}`);
  for (const slug of Object.keys(routes)) ids.add(`page:${slug}`);
  // Docs pages, one id per page (same slug in both languages).
  for (const l of ["en", "ar"] as const) for (const p of allPages(docsTree(l))) ids.add(`docs:${p.slug}`);
  return ids;
}

// ---------------------------------------------------------------------------
// Public capability search (handoff C05)
// ---------------------------------------------------------------------------

export type SearchAudience = "individual" | "enterprise" | "government" | "talent" | "kids";

type SearchDoc = {
  id: string;
  type: "product" | "capability";
  productId: string;
  audiences: SearchAudience[];
  // Lowercased haystacks for matching, per locale.
  haystackEn: string;
  haystackAr: string;
  // Display payload resolved at query time by locale.
  en: { title: string; summary: string };
  ar: { title: string; summary: string };
  destination: string;
};

/** Which audiences each product is most relevant to (mirrors the site's focus maps). */
const PRODUCT_AUDIENCES: Record<string, SearchAudience[]> = {
  education: ["individual", "enterprise", "government"],
  career: ["individual", "talent", "enterprise"],
  freelancing: ["talent", "enterprise", "individual"],
  kids: ["kids", "government"],
  languages: ["individual", "talent", "enterprise"],
  communities: ["individual", "talent", "enterprise"],
};

/** Build the in-memory search index from published products + their features. */
function buildSearchIndex(): SearchDoc[] {
  const docs: SearchDoc[] = [];
  for (const p of products) {
    const audiences = PRODUCT_AUDIENCES[p.id] ?? ["individual"];
    // One product-level document.
    docs.push({
      id: `product:${p.id}`,
      type: "product",
      productId: p.id,
      audiences,
      haystackEn: `${p.name} ${p.description} ${p.features.join(" ")}`.toLowerCase(),
      haystackAr: `${p.arabicName} ${p.arabicDescription} ${p.arabicFeatures.join(" ")}`.toLowerCase(),
      en: { title: p.name, summary: p.description },
      ar: { title: p.arabicName, summary: p.arabicDescription },
      destination: p.domain,
    });
    // One capability document per feature.
    p.features.forEach((feature, i) => {
      const arFeature = p.arabicFeatures[i] ?? feature;
      docs.push({
        id: `capability:${p.id}:${i}`,
        type: "capability",
        productId: p.id,
        audiences,
        haystackEn: `${feature} ${p.name}`.toLowerCase(),
        haystackAr: `${arFeature} ${p.arabicName}`.toLowerCase(),
        en: { title: feature, summary: `${feature} — part of ${p.name}.` },
        ar: { title: arFeature, summary: `${arFeature} — ضمن ${p.arabicName}.` },
        destination: p.domain,
      });
    });
  }
  return docs;
}

const SEARCH_INDEX = buildSearchIndex();

/** Forgiving matching (case, Arabic letter forms, diacritics, digits): see lib/search-synonyms.ts. */
const normalize = normalizeSearch;

export type SearchParams = {
  q: string;
  locale: Locale;
  product?: string | null;
  audience?: SearchAudience | null;
  cursor?: string | null;
  limit?: number;
};

export type SearchResultItem = {
  id: string;
  type: "product" | "capability";
  productId: string;
  title: string;
  summary: string;
  availability: "external";
  destination: string;
};

/**
 * Public capability/product search with deterministic cursor pagination.
 * Ranking: exact title match → title prefix → substring in haystack.
 */
export function searchPublic(params: SearchParams): {
  items: SearchResultItem[];
  nextCursor: string | null;
} {
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);
  const q = normalize(params.q.trim());
  // LM-NF-02: equal terms from the local synonym list (EN and AR). They only rank
  // below a direct match and can only find entries that already exist in the index.
  const synonyms = synonymsFor(q);

  let scored = SEARCH_INDEX.map((doc) => {
    const display = params.locale === "ar" ? doc.ar : doc.en;
    const haystack = normalize(params.locale === "ar" ? doc.haystackAr : doc.haystackEn);
    const title = normalize(display.title);
    let score = -1;
    if (!q) score = 0; // empty query lists everything (filtered below)
    else if (title === q) score = 3;
    else if (title.startsWith(q)) score = 2;
    else if (haystack.includes(q)) score = 1;
    else if (synonyms.length > 0) {
      // Whole words only, so "code" never hits "decode" and "مرتب" never hits "مرتبط".
      const titleWords = wordsOf(title);
      const hayWords = wordsOf(haystack);
      if (synonyms.some((s) => termIn(s, titleWords, title))) score = 0.8;
      else if (synonyms.some((s) => termIn(s, hayWords, haystack))) score = 0.5;
    }
    return { doc, display, score };
  }).filter((r) => r.score >= 0);

  if (params.product) scored = scored.filter((r) => r.doc.productId === params.product);
  if (params.audience) scored = scored.filter((r) => r.doc.audiences.includes(params.audience as SearchAudience));

  // Deterministic order: score desc, then stable id asc (id is the tie-breaker
  // the cursor relies on).
  scored.sort((a, b) => (b.score - a.score) || (a.doc.id < b.doc.id ? -1 : a.doc.id > b.doc.id ? 1 : 0));

  // Cursor is the last-returned doc id; resume strictly after it.
  const start = params.cursor ? scored.findIndex((r) => r.doc.id === params.cursor) + 1 : 0;
  const page = scored.slice(start, start + limit);
  const nextCursor = start + limit < scored.length ? page[page.length - 1]?.doc.id ?? null : null;

  const items: SearchResultItem[] = page.map((r) => ({
    id: r.doc.id,
    type: r.doc.type,
    productId: r.doc.productId,
    title: r.display.title,
    summary: r.display.summary,
    availability: "external" as const,
    destination: r.doc.destination,
  }));

  return { items, nextCursor };
}
