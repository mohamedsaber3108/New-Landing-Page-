// Title, description, canonical and Open Graph for Docs pages.
import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
import { DOCS_UI } from "./ui";
import type { DocsLocale, DocsPage } from "./types";

export function docsMetadata(locale: DocsLocale, page: DocsPage | null): Metadata {
  const t = DOCS_UI[locale];
  const title = page ? `${page.title} | ${t.homeTitle}` : t.homeTitle;
  const description = page ? page.summary : t.homeSubtitle;
  const path = page ? `/docs/${page.slug}` : "/docs";
  return {
    metadataBase: new URL(siteUrl()),
    title,
    description,
    alternates: { canonical: path, languages: { en: path, ar: path, "x-default": path } },
    openGraph: {
      title,
      description,
      url: `${siteUrl()}${path}`,
      siteName: locale === "ar" ? "يوزام" : "USAM",
      locale: locale === "ar" ? "ar_AR" : "en_US",
      alternateLocale: locale === "ar" ? ["en_US"] : ["ar_AR"],
      images: [{ url: `/og/docs-${locale}.png`, width: 1200, height: 630, alt: title }],
      type: page ? "article" : "website",
    },
    twitter: { card: "summary_large_image", title, description, images: [`/og/docs-${locale}.png`] },
  };
}
