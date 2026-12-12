import type { Metadata } from "next";
import { MkShell } from "@/components/marketing/mk-shell";
import { StoryView } from "@/components/marketing/mk-views";
import { MK_PAGES } from "@/lib/marketing/page-labels";
import { previewMetadata } from "@/lib/marketing/routes";
import { requestLocale } from "@/lib/request-locale";
import "@/components/marketing/marketing.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return previewMetadata(MK_PAGES[await requestLocale()].story.eyebrow);
}

export default async function PreviewStory() {
  const locale = await requestLocale();
  return <MkShell locale={locale} path="/preview/customers"><StoryView locale={locale} /></MkShell>;
}
