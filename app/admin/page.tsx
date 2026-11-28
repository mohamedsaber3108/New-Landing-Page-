// /admin: staff sign-in and admin shell (L-A1c / L-A3a). Not linked from the
// public site. noindex here and as an X-Robots-Tag header (proxy.ts), and
// Cache-Control: private, no-store like every page (proxy.ts, PR #11). It is
// NOT listed in robots.txt: a Disallow line would only advertise the path.
import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";
import { adminCopy } from "@/lib/admin/copy";
import { requestLocale } from "@/lib/request-locale";
import "./admin.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  return {
    title: adminCopy[locale].title,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
    openGraph: null,
  };
}

export default async function AdminPage() {
  return <AdminApp locale={await requestLocale()} />;
}
