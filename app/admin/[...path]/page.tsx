// /admin/<screen>: the same staff app, opened on one screen (for example /admin/leads).
// Only the fixed screen names in lib/admin/nav.ts are valid; anything else is a 404.
// No personal data is ever in these addresses.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminApp } from "@/components/admin/admin-app";
import { sectionFromSlug } from "@/lib/admin/nav";
import { requestAdminLocale } from "@/lib/request-locale";
import { adminMetadata } from "../admin-metadata";
import "../admin.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return adminMetadata();
}

export default async function AdminScreenPage({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const section = path.length === 1 ? sectionFromSlug(path[0]) : null;
  if (!section) notFound();
  return <AdminApp locale={await requestAdminLocale()} initialSection={section} />;
}
