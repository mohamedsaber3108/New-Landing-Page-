// M3: typed data for the ProductPage template, one entry per page.
// Every sentence comes from lib/copy (routes, page sections) or data/products.ts.
// Only button labels are new. Missing media is a TODO the page shows as TODO.

import { siteCopy } from "@/lib/copy";
import { products, type ProductId } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";
import type { SiteLocale } from "@/lib/locale";

export type MkMedia =
  | { kind: "demo"; demo: "features" | "steps" | "audience"; items: string[] }
  | { kind: "video"; src: string; poster: string; caption: string }
  | { kind: "todo"; note: string };

export type MkSection = { title: string; body: string; bullets?: string[]; media?: MkMedia };

export type MkProductPage = {
  slug: string;
  eyebrow: string;
  /** Two lines; the template puts a line break between them. */
  title: [string, string];
  subtitle: string;
  primary: { label: string; href: string; external?: boolean };
  secondary: { label: string; href: string };
  media: MkMedia;
  sections: MkSection[];
};

export const PRODUCT_PAGE_SLUGS = ["individuals", "enterprises", "government", "kids", "education", "career", "freelancing"] as const;
export type ProductPageSlug = (typeof PRODUCT_PAGE_SLUGS)[number];

const L = {
  en: { open: (n: string) => `Open ${n}`, guide: "Ask the guide", contact: "Contact USAM", features: "What you will find", yourGuide: "Your specialist guide", guideBody: (a: string, n: string) => `${a} is the specialist guide inside ${n}.`, start: "How to start", plans: "Accounts and plans", next: "Where to go next", mediaTodo: "Product screenshot or short clip (muted, looping) from the owner." },
  ar: { open: (n: string) => `افتح ${n}`, guide: "اسأل الدليل", contact: "تواصل مع يوزام", features: "ما الذي ستجده", yourGuide: "دليلك المتخصص", guideBody: (a: string, n: string) => `${a} هو الدليل المتخصص داخل ${n}.`, start: "كيف تبدأ", plans: "الحسابات والخطط", next: "إلى أين بعد ذلك", mediaTodo: "صورة للمنتج أو مقطع قصير صامت متكرر من المالك." },
};
const AGENT_AR: Record<string, string> = { Masar: "مسار", Rasheed: "رشيد", Dalel: "دليل", Azouz: "عزوز" };

/** Split a title at its middle word so it reads as two lines. */
function twoLines(s: string): [string, string] {
  const w = s.split(" ");
  if (w.length < 3) return [s, ""];
  const mid = Math.ceil(w.length / 2);
  return [w.slice(0, mid).join(" "), w.slice(mid).join(" ")];
}

function audiencePage(locale: SiteLocale, slug: ProductPageSlug, route: string): MkProductPage {
  const c = siteCopy[locale];
  const r = c.routes[route];
  const secs = c.page.sections[route] ?? [];
  const l = L[locale];
  return {
    slug,
    eyebrow: r.label,
    title: twoLines(r.title),
    subtitle: r.intro,
    primary: { label: l.guide, href: "/guide" },
    secondary: { label: l.contact, href: "/contact" },
    media: { kind: "demo", demo: "steps", items: secs.map((s) => s.title) },
    sections: [
      ...secs.map((s, i): MkSection => ({ title: s.title, body: s.body, media: i % 2 === 0 ? { kind: "demo", demo: "audience", items: [s.title] } : undefined })),
      { title: l.next, body: c.routes["how-it-works"].intro, bullets: (c.page.sections["how-it-works"] ?? []).map((s) => s.title) },
    ],
  };
}

function productPage(locale: SiteLocale, slug: ProductPageSlug, id: ProductId): MkProductPage {
  const p = products.find((x) => x.id === id)!;
  const ar = locale === "ar";
  const l = L[locale];
  const name = ar ? p.arabicName : p.name;
  const features = ar ? p.arabicFeatures : p.features;
  const c = siteCopy[locale];
  const route = id === "kids" ? c.page.sections.kids ?? [] : [];
  return {
    slug,
    eyebrow: name,
    title: twoLines(ar ? p.arabicTitle : p.title),
    subtitle: ar ? p.arabicDescription : p.description,
    primary: { label: l.open(name), href: handoffUrl(id, { lang: locale }), external: true },
    secondary: { label: l.guide, href: "/guide" },
    media: { kind: "demo", demo: "features", items: features },
    sections: [
      { title: l.features, body: ar ? p.arabicTask : p.task, bullets: features, media: { kind: "todo", note: l.mediaTodo } },
      { title: l.yourGuide, body: l.guideBody(ar ? AGENT_AR[p.agent] ?? p.agent : p.agent, name), media: { kind: "demo", demo: "audience", items: [ar ? AGENT_AR[p.agent] ?? p.agent : p.agent] } },
      ...route.map((s) => ({ title: s.title, body: s.body })),
      { title: l.start, body: c.routes["how-it-works"].intro, bullets: (c.page.sections["how-it-works"] ?? []).map((s) => s.title), media: { kind: "demo", demo: "steps", items: (c.page.sections["how-it-works"] ?? []).map((s) => s.title) } },
      { title: l.plans, body: (c.page.sections.pricing ?? [])[0]?.body ?? "" },
    ],
  };
}

export function productPageData(locale: SiteLocale, slug: ProductPageSlug): MkProductPage {
  switch (slug) {
    case "individuals": return audiencePage(locale, slug, "for-individuals");
    case "enterprises": return audiencePage(locale, slug, "for-enterprises");
    case "government": return audiencePage(locale, slug, "government");
    case "kids": return productPage(locale, slug, "kids");
    case "education": return productPage(locale, slug, "education");
    case "career": return productPage(locale, slug, "career");
    case "freelancing": return productPage(locale, slug, "freelancing");
  }
}
