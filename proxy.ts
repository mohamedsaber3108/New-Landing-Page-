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
  // LM-SEC-05 full CSP: a fresh nonce per page response. vinext reads the
  // nonce from this response header (enforced or report-only) and puts it on
  // every script it writes.
  response.headers.set(cspHeaderName(), pageCsp(newNonce()));
  return response;
}

/**
 * CSP_MODE picks how the browser treats the policy, without a code change:
 *   "enforce"      -> Content-Security-Policy (blocks what the policy forbids)
 *   anything else  -> Content-Security-Policy-Report-Only (default: the
 *                     browser only logs what it would block)
 * The default is report-only for the first deploy (judges, PR #43). Set
 * CSP_MODE=enforce in the server env once the console shows no refusals,
 * then restart the service. The nonce is sent in both modes.
 * Trade-off in report-only: only ONE CSP header is sent, because vinext reads
 * the nonce from the enforced header when one exists and would then find no
 * script-src. So frame-ancestors, base-uri, form-action and object-src are
 * reported, not enforced, until CSP_MODE=enforce. Framing stays blocked by
 * X-Frame-Options: DENY in both modes.
 */
export function cspHeaderName(): "Content-Security-Policy" | "Content-Security-Policy-Report-Only" {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  return env.CSP_MODE?.trim().toLowerCase() === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only";
}

/** 16 random bytes, base64. Only [A-Za-z0-9+/=], so it is safe in HTML. */
export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/**
 * The page Content-Security-Policy. Scripts run only with this response's
 * nonce ('strict-dynamic' lets those scripts load the app's own chunks).
 * Styles keep 'unsafe-inline' because React writes style attributes; the
 * rest is same-origin only. HSTS is set where TLS ends (nginx).
 */
export function pageCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/**
 * Security headers for every page (LM-SEC-05). The Content-Security-Policy is
 * set per response in proxy() because it carries a fresh nonce.
 */
export const PAGE_SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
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
