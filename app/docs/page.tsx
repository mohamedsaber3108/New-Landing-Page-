import type { Metadata } from "next";
import { DocsShell } from "@/components/docs/docs-shell";
import { DocsHome } from "@/components/docs/docs-views";
import { docsTree } from "@/lib/docs/nav";
import { DOCS_UI } from "@/lib/docs/ui";
import { requestLocale } from "@/lib/request-locale";
import "@/components/docs/docs.css";

// The page language follows the usam-locale cookie, like every other page.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = DOCS_UI[await requestLocale()];
  return { title: t.homeTitle, description: t.homeSubtitle, alternates: { canonical: "/docs" } };
}

export default async function DocsHomePage() {
  const locale = await requestLocale();
  const tree = docsTree(locale);
  return (
    <DocsShell locale={locale} tree={tree} currentSlug={null} crumbs={[{ label: DOCS_UI[locale].home }]} markdown={null}>
      <DocsHome locale={locale} tree={tree} />
    </DocsShell>
  );
}
