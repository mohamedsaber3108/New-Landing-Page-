import type { Metadata } from "next";
import Script from "next/script";
// Marketing-only styles (scroll-reveal, home-intro, backgrounds, anim, product-facts, site-footer) load from
// components/usam-site.tsx, so /docs and /admin do not download them (render-blocking CSS, C20).
import "./fonts.css";
import "./globals.css";
import "./research-landing.css";
import "./pricing.css";
import "../components/usam-logo.css";
import "./motion-tokens.css";
import "./motion-ui.css";
import "./motion-site.css";
import { INTRO_BOOT } from "@/lib/intro";
import { siteMetadata } from "@/lib/site-metadata";
import { dirFor } from "@/lib/locale";
import { requestLocale } from "@/lib/request-locale";

// Every page depends on the locale cookie: never prerender at build time.
export const dynamic = "force-dynamic";

// Title, description and Open Graph follow the locale cookie (lib/site-metadata.ts).
export async function generateMetadata(): Promise<Metadata> {
  return siteMetadata(await requestLocale());
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Server-rendered from the usam-locale cookie; unknown -> lang=en dir=ltr.
  const locale = await requestLocale();
  return (
    // suppressHydrationWarning: the intro script may set data-intro on <html> before React hydrates.
    <html lang={locale} dir={dirFor(locale)} suppressHydrationWarning>
      <body className="antialiased">
        {/* Constant script, no user input: starts the home intro before first paint (lib/intro.ts).
            next/script beforeInteractive puts it at the top of <head> with the page's CSP nonce (PR #43). */}
        <Script id="usam-intro-boot" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
        {children}
      </body>
    </html>
  );
}
