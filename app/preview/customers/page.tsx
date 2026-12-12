import type { Metadata } from "next";
import { MkShell } from "@/components/marketing/mk-shell";
import { CustomersView } from "@/components/marketing/mk-views";
import { MK_PAGES } from "@/lib/marketing/page-labels";
import { previewMetadata } from "@/lib/marketing/routes";
import { requestLocale } from "@/lib/request-locale";
import "@/components/marketing/marketing.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return previewMetadata(MK_PAGES[await requestLocale()].customers.eyebrow);
}

export default async function PreviewCustomers() {
  const locale = await requestLocale();
  return <MkShell locale={locale} path="/preview/customers"><CustomersView locale={locale} /></MkShell>;
}
