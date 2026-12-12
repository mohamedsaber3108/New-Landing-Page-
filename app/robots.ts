import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Admin/operations endpoints must never be indexed. /preview and /design-check
        // are review pages for the owner (M0 to M5), not live content.
        disallow: ["/api/", "/preview", "/design-check"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
