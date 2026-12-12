import type { Metadata } from "next";
import { MkShell } from "@/components/marketing/mk-shell";
import { MkHome } from "@/components/marketing/mk-views";
import { heroCopy } from "@/lib/marketing/copy";
import { previewMetadata } from "@/lib/marketing/routes";
import { requestLocale } from "@/lib/request-locale";
import "@/components/marketing/marketing.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const h = heroCopy(await requestLocale());
  return previewMetadata(h.line1, h.intro);
}

export default async function PreviewHome() {
  const locale = await requestLocale();
  return <MkShell locale={locale} path="/preview"><MkHome locale={locale} /></MkShell>;
}
