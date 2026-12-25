// Site title, description and Open Graph per locale (order 017 full Arabic, matrix LND-FE-08).
// The layout reads the usam-locale cookie and asks for the matching set.
import type { Metadata } from "next";
import type { SiteLocale } from "@/lib/locale";
import { siteUrl } from "@/lib/site";

const text: Record<SiteLocale, { title: string; description: string; ogLocale: string }> = {
  en: {
    title: "USAM — Learn, Grow, Earn",
    description: "USAM connects learning, career growth, freelancing, and early discovery in one ecosystem.",
    ogLocale: "en_US",
  },
  ar: {
    title: "يوزام — تعلّم، تطوّر، اكسب",
    description: "يوزام تربط بين التعلّم والنمو المهني والعمل الحر واكتشاف الأطفال في منظومة واحدة.",
    ogLocale: "ar_AR",
  },
};

export function siteMetadata(locale: SiteLocale): Metadata {
  const t = text[locale];
  return {
    metadataBase: new URL(siteUrl()),
    title: t.title,
    description: t.description,
    alternates: { canonical: "/", languages: { en: "/", ar: "/", "x-default": "/" } },
    openGraph: {
      title: t.title,
      description: t.description,
      url: siteUrl(),
      siteName: locale === "ar" ? "يوزام" : "USAM",
      locale: t.ogLocale,
      alternateLocale: locale === "ar" ? ["en_US"] : ["ar_AR"],
      images: [{ url: `/og/home-${locale}.png`, width: 1200, height: 630, alt: t.title }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: t.title, description: t.description, images: [`/og/home-${locale}.png`] },
    // PWA install (usam-pwa-kit). The worker is /pwa-sw.js with scope "/".
    manifest: "/pwa/manifest.webmanifest",
    icons: {
      icon: "/favicon.svg?v=11",
      shortcut: "/favicon.svg?v=11",
      apple: "/pwa/icons/apple-touch-icon.png",
    },
  };
}

/** One info page (data/products.ts routes): its own heading and intro, in the visitor's language.
 *  Without this every info page repeated the home page title and description. */
export function routeMetadata(locale: SiteLocale, slug: string, page: { title: string; intro: string }): Metadata {
  const brand = locale === "ar" ? "يوزام" : "USAM";
  const title = `${page.title.replace(/[.。]$/, "")} | ${brand}`;
  const path = `/${slug}`;
  const ogSlug = ["tools", "start", "try", "offer-check", "price-my-work", "finish-date", "templates", "job-or-independent"].includes(slug) ? "home" : slug;
  const image = `/og/${ogSlug}-${locale}.png`;
  return {
    title,
    description: page.intro,
    alternates: { canonical: path, languages: { en: path, ar: path, "x-default": path } },
    openGraph: { title, description: page.intro, url: `${siteUrl()}${path}`, siteName: brand, locale: text[locale].ogLocale, alternateLocale: locale === "ar" ? ["en_US"] : ["ar_AR"], type: "website", images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description: page.intro, images: [image] },
  };
}
