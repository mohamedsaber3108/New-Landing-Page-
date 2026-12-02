// proxy.ts: the matcher (checked with vinext's own matcher code) sends only
// page paths to the proxy, and the proxy appends Cookie to Vary and sets
// Cache-Control: private, no-cache (private, no-store on /admin).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Not in vinext's package exports, so imported by path (the real matcher code).
import { matchesMiddleware } from "../node_modules/vinext/dist/server/middleware-matcher.js";
import { NextRequest } from "next/server";
import { config, cspHeaderName, newNonce, pageCsp, proxy } from "@/proxy";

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

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;

describe("page security headers (LM-SEC-05)", () => {
  beforeEach(() => { ENV.CSP_MODE = "enforce"; });
  afterEach(() => { delete ENV.CSP_MODE; });
  it("every page and /admin get the safe set", () => {
    for (const path of ["/", "/about", "/admin"]) {
      const res = proxy(new NextRequest(new URL("http://x" + path)) as never);
      expect(res.headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(res.headers.get("referrer-policy"), path).toBe("strict-origin-when-cross-origin");
      expect(res.headers.get("x-frame-options"), path).toBe("DENY");
      const csp = res.headers.get("content-security-policy") ?? "";
      for (const part of ["default-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'", "'strict-dynamic'"]) expect(csp, path).toContain(part);
      expect(csp, path).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/]{22}==' 'strict-dynamic'/);
      expect(csp, "scripts never run inline without the nonce").not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
      expect(res.headers.get("permissions-policy"), path).toContain("camera=()");
    }
  });
});

describe("CSP nonce (LM-SEC-05 full CSP)", () => {
  beforeEach(() => { ENV.CSP_MODE = "enforce"; });
  afterEach(() => { delete ENV.CSP_MODE; });
  const nonceOf = (csp: string | null) => /'nonce-([^']+)'/.exec(csp ?? "")?.[1];
  it("is new on every response", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) seen.add(nonceOf(proxy().headers.get("content-security-policy"))!);
    expect(seen.size).toBe(50);
  });
  it("is 16 random bytes in base64, with no HTML characters", () => {
    for (let i = 0; i < 20; i++) {
      const n = newNonce();
      expect(n).toMatch(/^[A-Za-z0-9+/]{22}==$/);
      expect(atob(n).length).toBe(16);
    }
  });
  it("is the one vinext reads back for its scripts", async () => {
    const { getScriptNonceFromHeader } = await import("../node_modules/vinext/dist/server/csp.js");
    const csp = pageCsp("abcABC123+/=");
    expect(getScriptNonceFromHeader(csp)).toBe("abcABC123+/=");
  });
});

describe("CSP_MODE (judges PR #43: report-only without a redeploy)", () => {
  afterEach(() => { delete ENV.CSP_MODE; });
  it("default (unset) is report-only: one Report-Only header with the nonce, no enforced CSP", () => {
    delete ENV.CSP_MODE;
    const res = proxy();
    expect(res.headers.get("content-security-policy")).toBeNull();
    const ro = res.headers.get("content-security-policy-report-only") ?? "";
    expect(ro).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/]{22}==' 'strict-dynamic'/);
    expect(res.headers.get("x-frame-options"), "framing still blocked").toBe("DENY");
  });
  it("vinext still finds the nonce in report-only mode", async () => {
    delete ENV.CSP_MODE;
    const { getScriptNonceFromHeaders } = await import("../node_modules/vinext/dist/server/csp.js");
    const res = proxy();
    const nonce = /'nonce-([^']+)'/.exec(res.headers.get("content-security-policy-report-only") ?? "")?.[1];
    expect(getScriptNonceFromHeaders(res.headers)).toBe(nonce);
  });
  it("CSP_MODE=enforce sends the enforced header only", () => {
    ENV.CSP_MODE = " Enforce ";
    const res = proxy();
    expect(res.headers.get("content-security-policy")).toContain("'strict-dynamic'");
    expect(res.headers.get("content-security-policy-report-only")).toBeNull();
  });
  it("any other value stays report-only (fails safe to logging, never to no CSP)", () => {
    for (const v of ["", "off", "report-only", "true"]) {
      ENV.CSP_MODE = v;
      expect(cspHeaderName(), v).toBe("Content-Security-Policy-Report-Only");
    }
  });
});
