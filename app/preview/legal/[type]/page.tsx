import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MkShell } from "@/components/marketing/mk-shell";
import { LegalView } from "@/components/marketing/mk-views";
import { getPolicy, type PolicyType } from "@/lib/legal/policies";
import { previewMetadata } from "@/lib/marketing/routes";
import { requestLocale } from "@/lib/request-locale";
import "@/components/marketing/marketing.css";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { type } = await params;
  const p = getPolicy(type);
  return p ? previewMetadata(p.title[await requestLocale()]) : {};
}

export default async function PreviewLegal({ params }: Params) {
  const { type } = await params;
  const policy = getPolicy(type);
  if (!policy) notFound();
  const locale = await requestLocale();
  return <MkShell locale={locale} path={`/preview/legal/${type}`}><LegalView locale={locale} type={type as PolicyType} title={policy.title[locale]} scope={policy.scope[locale]} /></MkShell>;
}
