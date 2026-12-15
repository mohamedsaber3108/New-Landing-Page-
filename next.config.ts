import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Title, description, canonical and Open Graph always go in <head>, for every
  // client. Without this, browsers and Googlebot get them streamed into <body>
  // (Next.js streaming metadata); a canonical outside <head> is ignored by search
  // engines. Our metadata is a locale lookup, so streaming saved nothing.
  htmlLimitedBots: /.*/,
  // HTML cache headers (Vary: Cookie, Cache-Control: private, no-cache) live in
  // proxy.ts: vinext did not apply a headers() rule here to App Router pages.
};

export default nextConfig;
