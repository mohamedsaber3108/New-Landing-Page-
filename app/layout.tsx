import type { Metadata } from "next";
import "./fonts.css";
import "./globals.css";
import "./research-landing.css";
import "../components/usam-logo.css";
import "./motion-tokens.css";
import "../components/scroll-reveal.css";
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
    <html lang={locale} dir={dirFor(locale)}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
