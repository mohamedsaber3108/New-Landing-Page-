import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsShell } from "@/components/docs/docs-shell";
import { DocsArticle } from "@/components/docs/docs-views";
import { breadcrumb, docsTree, findPage, pageMarkdown } from "@/lib/docs/nav";
import { DOCS_UI } from "@/lib/docs/ui";
import { requestLocale } from "@/lib/request-locale";
import "@/components/docs/docs.css";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const locale = await requestLocale();
  const page = findPage(docsTree(locale), slug.join("/"));
  if (!page) return {};
  return { title: `${page.title} | ${DOCS_UI[locale].homeTitle}`, description: page.summary, alternates: { canonical: `/docs/${page.slug}` } };
}

export default async function DocsArticlePage({ params }: Params) {
  const { slug } = await params;
  const locale = await requestLocale();
  const tree = docsTree(locale);
  // Only pages in the docs tree exist; anything else is a real 404.
  const page = findPage(tree, slug.join("/"));
  if (!page) notFound();
  return (
    <DocsShell locale={locale} tree={tree} currentSlug={page.slug} crumbs={breadcrumb(tree, page)} markdown={pageMarkdown(page)}>
      <DocsArticle locale={locale} tree={tree} page={page} />
    </DocsShell>
  );
}
