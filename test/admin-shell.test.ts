// L-A1c / L-A3a admin shell: copy parity, permission labels, idle constant,
// noindex (metadata + header), not linked from the public site. Screen
// behaviour (sign-in, MFA, enrol, step-up, timeout) runs in a real browser in
// e2e/admin.spec.mjs.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/request-locale", () => ({ requestLocale: async () => "ar", requestAdminLocale: async () => "ar" }));

import { generateMetadata } from "@/app/admin/page";
import { AdminApp } from "@/components/admin/admin-app";
import { USAMSite } from "@/components/usam-site";
import { ADMIN_IDLE_MS, ADMIN_WARN_BEFORE_MS, adminCopy, westernDigits } from "@/lib/admin/copy";
import { PERMISSIONS, ROLE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { SESSION_IDLE_MS } from "@/lib/api/staff-session";
import { STAFF_ROLES } from "@/db/schema";
import { isAdminPath, proxy } from "@/proxy";

function shape(value: unknown): unknown {
  if (typeof value === "function") return "fn";
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape((value as Record<string, unknown>)[k])]));
  return typeof value;
}

describe("admin copy", () => {
  it("English and Arabic have the same keys", () => {
    expect(shape(adminCopy.ar)).toEqual(shape(adminCopy.en));
  });

  it("every permission and role has a label in both languages, and Arabic text is Arabic", () => {
    for (const locale of ["en", "ar"] as const) {
      for (const p of PERMISSIONS) expect(adminCopy[locale].permissions[p], `${locale} ${p}`).toBeTruthy();
      for (const r of STAFF_ROLES) expect(adminCopy[locale].roles[r], `${locale} ${r}`).toBeTruthy();
    }
    for (const p of PERMISSIONS) expect(adminCopy.ar.permissions[p]).toMatch(/[\u0600-\u06ff]/);
    // The home list comes from the fixed role list.
    expect(ROLE_PERMISSIONS.lead_inbox_agent.map((p) => adminCopy.en.permissions[p])).toEqual(["See leads", "Assign leads", "Change a lead's status", "See the overview numbers"]);
  });

  it("the idle warning matches the server's idle end and comes 2 minutes before it", () => {
    expect(ADMIN_IDLE_MS).toBe(SESSION_IDLE_MS);
    expect(ADMIN_WARN_BEFORE_MS).toBe(2 * 60_000);
  });

  it("Arabic-Indic digits become 0-9 (both digit sets)", () => {
    expect(westernDigits("١٢٣٤٥٦")).toBe("123456");
    expect(westernDigits("۷۸۹۰۱۲")).toBe("789012");
    expect(westernDigits("ABCDE-FGHIJ")).toBe("ABCDE-FGHIJ");
  });
});

describe("first HTML (before JavaScript)", () => {
  it("has the live region in the tree, a loading line and a no-JavaScript message, in the page language", () => {
    for (const locale of ["en", "ar"] as const) {
      const html = renderToStaticMarkup(createElement(AdminApp, { locale }));
      expect(html).toContain('role="status" aria-live="polite"');
      expect(html).toContain(adminCopy[locale].loading);
      expect(html).toContain(`<noscript><p class="admin-error">${adminCopy[locale].noScript}</p></noscript>`);
      expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    }
  });
});

describe("noindex and not public", () => {
  it("the page metadata says noindex, nofollow and has no canonical or Open Graph", async () => {
    const meta = await generateMetadata();
    expect(meta.robots).toMatchObject({ index: false, follow: false });
    expect(meta.alternates).toEqual({ canonical: null });
    expect(meta.openGraph).toBeNull();
    expect(meta.title).toBe(adminCopy.ar.title);
  });

  it("the proxy adds X-Robots-Tag only on /admin paths", () => {
    const at = (p: string) => proxy({ nextUrl: new URL(`https://x.test${p}`) } as never);
    expect(at("/admin").headers.get("x-robots-tag")).toMatch(/noindex/);
    expect(at("/admin/x").headers.get("x-robots-tag")).toMatch(/noindex/);
    expect(at("/admin").headers.get("cache-control")).toBe("private, no-store");
    expect(at("/").headers.get("x-robots-tag")).toBeNull();
    expect(isAdminPath("/administration")).toBe(false);
  });

  it("the public site never links to /admin", () => {
    for (const locale of ["en", "ar"] as const) {
      const html = renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale }));
      expect(html).not.toMatch(/href="\/admin/);
    }
  });
});
