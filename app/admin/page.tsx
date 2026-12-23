// /admin: staff sign-in and admin shell (L-A1c / L-A3a). Not linked from the
// public site. noindex here and as an X-Robots-Tag header (proxy.ts), and
// Cache-Control: private, no-store like every page (proxy.ts, PR #11). It is
// NOT listed in robots.txt: a Disallow line would only advertise the path.
// Each screen has its own address (/admin/leads, see app/admin/[...path]/page.tsx).
import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";
import { requestAdminLocale } from "@/lib/request-locale";
import { adminMetadata } from "./admin-metadata";
import "./admin.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return adminMetadata();
}

export default async function AdminPage() {
  return <AdminApp locale={await requestAdminLocale()} initialSection="overview" />;
}
