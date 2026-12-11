import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsShell } from "@/components/docs/docs-shell";
import { DocsArticle } from "@/components/docs/docs-views";
import { breadcrumb, docsTree, findPage, navTree } from "@/lib/docs/nav";
import { docsMetadata } from "@/lib/docs/meta";
import { requestLocale } from "@/lib/request-locale";
import { DocsFontPreloads } from "@/lib/docs/fonts";
import "@/components/docs/docs.css";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const locale = await requestLocale();
  const page = findPage(docsTree(locale), slug.join("/"));
  return page ? docsMetadata(locale, page) : {};
}

export default async function DocsArticlePage({ params }: Params) {
  const { slug } = await params;
  const locale = await requestLocale();
  const tree = docsTree(locale);
  // Only pages in the docs tree exist; anything else is a real 404.
  const page = findPage(tree, slug.join("/"));
  if (!page) notFound();
  return (
    <>
    <DocsFontPreloads locale={locale} />
    <DocsShell locale={locale} tree={navTree(tree)} currentSlug={page.slug} crumbs={breadcrumb(tree, page)} markdown={page.markdown}>
      <DocsArticle locale={locale} tree={tree} page={page} />
    </DocsShell>
    </>
  );
}
