// Next 16 / vinext request proxy (formerly middleware).
//
// HTML pages depend on the usam-locale cookie (server-rendered <html lang dir>
// and page text), so no shared cache may store them or serve one visitor's
// language to another. vinext ignores a `Vary` from next.config headers()
// for these pages, so the headers are set here.
//
// The matcher below limits the proxy to page paths only: API routes, build
// assets and every file with an extension (svg, png, fonts, robots.txt,
// sitemap.xml, ...) never reach it, so they keep their own caching.

import { NextResponse, type NextRequest } from "next/server";

export function proxy(request?: NextRequest) {
  const response = NextResponse.next();
  // Append: vinext merges this with its own Vary values (RSC, Next-Router-*),
  // it does not replace them.
  response.headers.append("Vary", "Cookie");
  // Public pages: "private, no-cache" keeps shared caches (CDN, proxy) from
  // storing them and makes the browser revalidate, but unlike "no-store" it
  // lets browsers use the back-forward cache, so Back and Forward restore the
  // page, language, theme and scroll position (LND-FE-01). The staff area
  // keeps "no-store": it must never sit in any cache.
  const admin = request ? isAdminPath(request.nextUrl.pathname) : false;
  response.headers.set("Cache-Control", admin ? "private, no-store" : "private, no-cache");
  // L-A3a: the staff area is never indexed (the page also has robots noindex).
  if (admin) response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  for (const [name, value] of Object.entries(PAGE_SECURITY_HEADERS)) response.headers.set(name, value);
  return response;
}

/**
 * Security headers for every page (LM-SEC-05). Safe set that does not touch
 * scripts: the pages carry inline framework data scripts, so a script-src
 * policy needs nonces first (follow-up). HSTS is set where TLS ends (nginx).
 */
export const PAGE_SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
} as const;

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export const config = {
  // "/" plus any path with no dot that is not under api/, _next/, assets/ or
  // brand/. Pages never contain a dot; static files always do. Written without
  // ".*" inside the look-ahead because vinext rejects that as unsafe and would
  // then run the proxy on every path. Tested in test/proxy-matcher.test.ts.
  matcher: ["/", "/((?!api/|api$|_next/|assets/|brand/)[^.]+)"],
};
