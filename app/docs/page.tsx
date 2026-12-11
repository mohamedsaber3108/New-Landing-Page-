import type { Metadata } from "next";
import { DocsShell } from "@/components/docs/docs-shell";
import { DocsHome } from "@/components/docs/docs-views";
import { docsTree, navTree } from "@/lib/docs/nav";
import { docsMetadata } from "@/lib/docs/meta";
import { DOCS_UI } from "@/lib/docs/ui";
import { requestLocale } from "@/lib/request-locale";
import { DocsFontPreloads } from "@/lib/docs/fonts";
import "@/components/docs/docs.css";

// The page language follows the usam-locale cookie, like every other page.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return docsMetadata(await requestLocale(), null);
}

export default async function DocsHomePage() {
  const locale = await requestLocale();
  const tree = docsTree(locale);
  return (
    <>
    <DocsFontPreloads locale={locale} />
    <DocsShell locale={locale} tree={navTree(tree)} currentSlug={null} crumbs={[{ label: DOCS_UI[locale].home }]} markdown={null}>
      <DocsHome locale={locale} tree={tree} />
    </DocsShell>
    </>
  );
}
