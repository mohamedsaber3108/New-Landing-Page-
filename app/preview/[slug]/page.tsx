import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MkShell } from "@/components/marketing/mk-shell";
import { AboutView, CareersView, ChangelogView, ContactView, CustomersView, MethodView, PricingView, ProductPageView, SecurityView } from "@/components/marketing/mk-views";
import { PRODUCT_PAGE_SLUGS, productPageData, type ProductPageSlug } from "@/lib/marketing/pages";
import { MK_PAGES } from "@/lib/marketing/page-labels";
import { PREVIEW_SINGLE, previewMetadata, type PreviewSingle } from "@/lib/marketing/routes";
import { requestLocale } from "@/lib/request-locale";
import "@/components/marketing/marketing.css";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };
const isProduct = (s: string): s is ProductPageSlug => (PRODUCT_PAGE_SLUGS as readonly string[]).includes(s);
const isSingle = (s: string): s is PreviewSingle => (PREVIEW_SINGLE as readonly string[]).includes(s);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const locale = await requestLocale();
  if (isProduct(slug)) { const p = productPageData(locale, slug); return previewMetadata(p.eyebrow, p.subtitle); }
  if (isSingle(slug)) { const L = MK_PAGES[locale][slug]; return previewMetadata("eyebrow" in L ? L.eyebrow : slug); }
  return {};
}

const VIEWS = { pricing: PricingView, customers: CustomersView, changelog: ChangelogView, about: AboutView, careers: CareersView, method: MethodView, security: SecurityView, contact: ContactView };

export default async function PreviewPage({ params }: Params) {
  const { slug } = await params;
  const locale = await requestLocale();
  let body;
  if (isProduct(slug)) body = <ProductPageView page={productPageData(locale, slug)} locale={locale} />;
  else if (isSingle(slug)) { const V = VIEWS[slug]; body = <V locale={locale} />; }
  else notFound();
  return <MkShell locale={locale} path={`/preview/${slug}`}>{body}</MkShell>;
}
