import type { Metadata } from "next";
import { USAMSite } from "@/components/usam-site";
import { routes } from "@/data/products";
import { notFound, redirect } from "next/navigation";
import { offerArabic, requestLocale } from "@/lib/request-locale";
import { siteCopy } from "@/lib/copy";
import { routeMetadata } from "@/lib/site-metadata";
import { loadPublicOverrides } from "@/lib/content/public-overrides";
import { JsonLd } from "@/components/json-ld";
import { faqLd } from "@/lib/seo/json-ld";
/**
 * Published FAQ text per language, only where it differs from the built-in text.
 * The store module is loaded lazily: it pulls in the Workers runtime ("cloudflare:"),
 * which a plain Node server (the CI axe job) cannot load. A static import made every
 * info page answer 500 there. Any load or read problem keeps the built-in text.
 */
async function publishedFaqOverride() {
  try {
    const { builtInFaq, publicFaq } = await import("@/lib/content/faq");
    const out: { en?: { title: string; body: string }[]; ar?: { title: string; body: string }[] } = {};
    for (const l of ["en", "ar"] as const) {
      const items = await publicFaq(l);
      if (JSON.stringify(items) !== JSON.stringify(builtInFaq(l))) out[l] = items;
    }
    return Object.keys(out).length ? out : undefined;
  } catch {
    return undefined;
  }
}

// Rendered per request: <html lang dir> and the text depend on the locale cookie.
export const dynamic = "force-dynamic";

// Each info page names itself as canonical (the layout's "/" would point every page at the home page)
// and has its own title and description in the visitor's language.
export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug.length !== 1 || !Object.hasOwn(routes, slug[0])) return {};
  const locale = await requestLocale();
  const page = siteCopy[locale].routes[slug[0]] ?? routes[slug[0]];
  return routeMetadata(locale, slug[0], page);
}

export default async function InformationPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  if (slug.length === 1 && slug[0] === "for-business") redirect("/for-enterprises");
  if (slug.length !== 1 || !Object.hasOwn(routes, slug[0])) notFound(); // own keys only, never constructor or __proto__
  // R14c: the FAQ page shows the published text (both languages, so a language switch
  // keeps it); without a published row the built-in text in lib/copy is used.
  const faq = slug[0] === "faq" ? await publishedFaqOverride() : undefined;
  const locale = await requestLocale();
  const faqItems = slug[0] === "faq" ? (faq?.[locale] ?? siteCopy[locale].page.faq) : null;
  return (
    <>
      {faqItems && <JsonLd id="ld-faq" data={faqLd(faqItems)} />}
      <USAMSite kind="info" slug={slug[0]} initialLocale={locale} faq={faq} offerArabic={await offerArabic()} overrides={await loadPublicOverrides()} />
    </>
  );
}
