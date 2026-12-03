// /admin/setup: an invited person sets a passphrase with a one-time link
// (O19-L14d). Not linked from the public site; noindex like /admin (proxy.ts
// also sends no-store and X-Robots-Tag for every /admin/ path).
import type { Metadata } from "next";
import { AdminSetup } from "@/components/admin/admin-setup";
import { setupCopy } from "@/lib/admin/staff-invite-copy";
import { requestLocale } from "@/lib/request-locale";
import "../admin.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  return {
    title: setupCopy[locale].title,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
    openGraph: null,
  };
}

export default async function AdminSetupPage() {
  return <AdminSetup locale={await requestLocale()} />;
}
