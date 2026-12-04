// LM-ADM-10b: leads, policies, staff, overview and policy publish use AdminState.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminLeads } from "@/components/admin/admin-leads";
import { AdminOverview } from "@/components/admin/admin-overview";
import { AdminPolicies } from "@/components/admin/admin-policies";
import { AdminStaff } from "@/components/admin/admin-staff";
import { AdminState } from "@/components/admin/admin-state";
import { adminCopy } from "@/lib/admin/copy";

const read = (p: string) => readFileSync(p, "utf8");
const html = (c: unknown, props: Record<string, unknown>) => renderToStaticMarkup(createElement(c as never, props as never));
const end = () => {};
const LOCALES = ["en", "ar"] as const;

describe("tabs show one loading state first", () => {
  it("leads, policies, staff and overview, in both languages", () => {
    for (const locale of LOCALES) {
      const t = adminCopy[locale];
      const base = { t, locale, onSessionEnd: end };
      for (const out of [html(AdminLeads, base), html(AdminPolicies, base), html(AdminStaff, { ...base, canManage: false, onStepUp: end }), html(AdminOverview, base)]) {
        expect(out).toContain('data-state="loading"');
        expect(out).not.toContain('data-state="empty"');
      }
    }
  });
});

describe("error path with Retry", () => {
  it("each tab's failed text shows as an alert with a Retry button", () => {
    for (const locale of LOCALES) {
      const t = adminCopy[locale];
      for (const message of [t.leads.failed, t.policies.failed, t.staff.failed]) {
        const out = html(AdminState, { kind: "error", t, locale, message, onRetry: end });
        expect(out).toContain('role="alert"');
        expect(out).toContain(message);
        expect(out).toContain(t.states.retry);
        expect(out).toContain("<button");
      }
    }
  });

  it("stale keeps the tab's text, the time and Retry", () => {
    const t = adminCopy.ar;
    const out = html(AdminState, { kind: "stale", t, locale: "ar", message: t.leads.failed, onRetry: end, updatedAt: "2026-12-04T10:00:00Z" });
    expect(out).toContain(t.leads.failed);
    expect(out).toContain("<time");
    expect(out).toContain("<button");
  });
});

describe("tab wiring", () => {
  it("leads, policies and staff: error or stale with Retry, empty before the count", () => {
    for (const [f, rows] of [["leads", "leads"], ["policies", "rows"], ["staff", "rows"]] as const) {
      const src = read(`components/admin/admin-${f}.tsx`);
      expect(src, f).toContain(`kind={${rows}.length > 0 ? "stale" : "error"}`);
      expect(src, f).toContain("onRetry={retry}");
      expect(src, f).toContain(`${rows}.length === 0 ? <AdminState kind="empty"`);
    }
  });

  it("overview, publish and the shell pass the page language", () => {
    expect(read("components/admin/admin-overview.tsx")).toContain('kind="empty" t={t} locale={locale}');
    const pub = read("components/admin/admin-policy-publish.tsx");
    expect(pub).toContain('kind="error" t={t} locale={locale} message={X.historyFailed}');
    expect(pub).toContain('kind="empty" t={t} locale={locale} message={X.historyEmpty}');
    expect(read("components/admin/admin-app.tsx")).toContain("<AdminPolicies t={t} locale={locale}");
  });
});
