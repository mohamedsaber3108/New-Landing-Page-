// Shared by every /admin screen: noindex in the page too (the proxy also sends X-Robots-Tag).
import type { Metadata } from "next";
import { adminCopy } from "@/lib/admin/copy";
import { requestAdminLocale } from "@/lib/request-locale";

export async function adminMetadata(): Promise<Metadata> {
  const locale = await requestAdminLocale();
  return {
    title: adminCopy[locale].title,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
    openGraph: null,
  };
}
