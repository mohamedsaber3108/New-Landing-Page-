import type { MetadataRoute } from "next";
import { SITEMAP_PATHS, siteUrl } from "@/lib/site";
import { allPages, docsTree } from "@/lib/docs/nav";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const now = new Date();
  const site: MetadataRoute.Sitemap = SITEMAP_PATHS.map((path) => ({
    url: `${base}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
  // Docs articles (same slugs in English and Arabic; the language follows the visitor's cookie).
  const docs: MetadataRoute.Sitemap = allPages(docsTree("en")).map((p) => ({
    url: `${base}/docs/${p.slug}`,
    lastModified: p.updated ? new Date(p.updated) : now,
    changeFrequency: "monthly",
    priority: 0.5,
  }));
  return [...site, ...docs];
}
