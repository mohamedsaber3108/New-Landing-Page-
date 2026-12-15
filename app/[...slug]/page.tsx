import type { Metadata } from "next";
import { USAMSite } from "@/components/usam-site";
import { routes } from "@/data/products";
import { notFound, redirect } from "next/navigation";
import { requestLocale } from "@/lib/request-locale";
import { siteCopy } from "@/lib/copy";
import { routeMetadata } from "@/lib/site-metadata";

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
  return <USAMSite kind="info" slug={slug[0]} initialLocale={await requestLocale()} />;
}
