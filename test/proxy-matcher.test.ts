// proxy.ts: the matcher (checked with vinext's own matcher code) sends only
// page paths to the proxy, and the proxy appends Cookie to Vary and sets
// Cache-Control: private, no-cache (private, no-store on /admin).

import { describe, expect, it, vi } from "vitest";
// Not in vinext's package exports, so imported by path (the real matcher code).
import { matchesMiddleware } from "../node_modules/vinext/dist/server/middleware-matcher.js";
import { NextRequest } from "next/server";
import { config, proxy } from "@/proxy";

const match = (path: string) => matchesMiddleware(path, config.matcher, new Request(`http://x${path}`));

describe("proxy matcher", () => {
  it("runs on page paths", () => {
    for (const path of ["/", "/faq", "/for-enterprises", "/privacy-requests", "/contact"]) {
      expect(match(path), path).toBe(true);
    }
  });

  it("skips API routes, build assets and static files (so they are not no-store)", () => {
    for (const path of [
      "/api",
      "/api/v1/leads",
      "/_next/static/chunk.js",
      "/assets/app.css",
      "/brand/usam-logo.png",
      "/favicon.svg",
      "/robots.txt",
      "/sitemap.xml",
      "/fonts/x.woff2",
    ]) {
      expect(match(path), path).toBe(false);
    }
  });

  it("is accepted by vinext as safe (no fallback to every path)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    match("/favicon.svg");
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("proxy headers", () => {
  it("appends Cookie to Vary and sets private, no-cache (bfcache allowed) on public pages", () => {
    const res = proxy();
    expect(res.headers.get("Vary")).toContain("Cookie");
    expect(res.headers.get("Cache-Control")).toBe("private, no-cache");
  });

  it("keeps private, no-store on /admin", () => {
    const res = proxy({ nextUrl: { pathname: "/admin/leads" } } as never);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });
});

describe("page security headers (LM-SEC-05)", () => {
  it("every page and /admin get the safe set", () => {
    for (const path of ["/", "/about", "/admin"]) {
      const res = proxy(new NextRequest(new URL("http://x" + path)) as never);
      expect(res.headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(res.headers.get("referrer-policy"), path).toBe("strict-origin-when-cross-origin");
      expect(res.headers.get("x-frame-options"), path).toBe("DENY");
      const csp = res.headers.get("content-security-policy") ?? "";
      for (const part of ["frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"]) expect(csp, path).toContain(part);
      expect(csp, "no script-src yet: inline framework scripts need nonces first").not.toContain("script-src");
      expect(res.headers.get("permissions-policy"), path).toContain("camera=()");
    }
  });
});

