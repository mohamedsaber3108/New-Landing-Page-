// Shared by every /admin screen: noindex in the page too (the proxy also sends X-Robots-Tag).
import type { Metadata } from "next";
import { adminCopy } from "@/lib/admin/copy";
import { requestLocale } from "@/lib/request-locale";

export async function adminMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  return {
    title: adminCopy[locale].title,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
    openGraph: null,
  };
}
