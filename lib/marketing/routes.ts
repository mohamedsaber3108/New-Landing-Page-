// The /preview pages (not live; not indexed). Shared metadata helper.
import type { Metadata } from "next";
import { PRODUCT_PAGE_SLUGS } from "./pages";

export const PREVIEW_SINGLE = ["pricing", "customers", "changelog", "about", "careers", "method", "security", "contact"] as const;
export type PreviewSingle = (typeof PREVIEW_SINGLE)[number];
export const PREVIEW_SLUGS = [...PRODUCT_PAGE_SLUGS, ...PREVIEW_SINGLE] as const;

/** Preview pages never enter a search index and never claim a canonical live URL. */
export function previewMetadata(title: string, description?: string): Metadata {
  return { title: `${title} | USAM preview`, description, robots: { index: false, follow: false, nocache: true } };
}
