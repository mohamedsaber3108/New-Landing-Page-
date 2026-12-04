// LM-ADM-10c: one persistent live region, focus after Retry, thicker tab tests.
// Approach: ListStatus is a props-driven component, so every state of a list
// tab (loading, count, empty, error, stale) is rendered with
// renderToStaticMarkup and the tab's own EN/AR copy, with no effects needed.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminAudit } from "@/components/admin/admin-audit";
import { AdminHealth } from "@/components/admin/admin-health";
import { AdminLeads } from "@/components/admin/admin-leads";
import { AdminOutbox } from "@/components/admin/admin-outbox";
import { AdminOverview } from "@/components/admin/admin-overview";
import { AdminPolicies } from "@/components/admin/admin-policies";
import { AdminConsent, AdminPrivacy } from "@/components/admin/admin-privacy";
import { AdminStaff } from "@/components/admin/admin-staff";
import { AdminState, ListStatus } from "@/components/admin/admin-state";
import { adminCopy } from "@/lib/admin/copy";

const read = (p: string) => readFileSync(p, "utf8");
const html = (c: unknown, props: Record<string, unknown>) => renderToStaticMarkup(createElement(c as never, props as never));
const n = (s: string, x: string) => s.split(x).length - 1;
const end = () => {};
const LOCALES = ["en", "ar"] as const;
const TABS = ["leads", "audit", "privacy", "outbox", "policies", "staff"] as const;
type C = { loading: string; failed: string; empty: string; count: (k: number) => string };

describe("first render of every tab", () => {
  it("has the one persistent status wrapper, the loading state and no alert", () => {
    for (const locale of LOCALES) {
      const t = adminCopy[locale];
      const base = { t, locale, onSessionEnd: end };
      const all = [AdminLeads, AdminPolicies, AdminOverview, AdminAudit, AdminOutbox, AdminPrivacy, AdminConsent, AdminHealth].map((c) => html(c, base));
      all.push(html(AdminStaff, { ...base, canManage: false, onStepUp: end }));
      for (const out of all) {
        expect(out).toContain('data-state="loading"');
        expect(n(out, 'div role="status"')).toBe(1);
        expect(out).not.toContain('role="alert"');
      }
    }
  });
});

describe("ListStatus with each list tab's copy", () => {
  for (const locale of LOCALES) {
    for (const tab of TABS) {
      it(`${tab} ${locale}: loading, empty, count, error with Retry, stale`, () => {
        const t = adminCopy[locale];
        const c = t[tab] as unknown as C;
        const p = { t, locale, loading: c.loading, failedText: c.failed, empty: c.empty, count: c.count(2), onRetry: end };
        const show = (o: Record<string, unknown>) => html(ListStatus, { ...p, busy: false, failed: false, rows: 0, ...o });
        const same = '<div role="status">';

        const loading = show({ busy: true });
        expect(loading).toContain('data-state="loading"');
        expect(loading).toContain(c.loading);

        const empty = show({});
        expect(empty).toContain('data-state="empty"');
        expect(empty).toContain(c.empty);
        expect(empty).not.toContain(p.count);

        const list = show({ rows: 2 });
        expect(list).toContain(p.count);
        expect(list).not.toContain("data-state");

        const error = show({ failed: true });
        expect(error).toContain('role="alert"');
        expect(error).toContain(c.failed);
        expect(error).toContain(t.states.retry);
        expect(error).toContain("<button");
        expect(error).toContain('<div role="status"></div>');

        const stale = show({ failed: true, rows: 2, updatedAt: "2026-12-04T10:00:00Z" });
        expect(stale).toContain('data-state="stale"');
        expect(stale).toContain("<time");
        expect(stale).toContain("<button");
        expect(stale).not.toContain('role="alert"');
        expect(stale).toContain(t.states.stale); // says the rows may be old (PR 67 low 2)
        expect(stale).not.toContain(c.failed);

        for (const out of [loading, empty, list, error, stale]) {
          expect(out).toContain(same);
          expect(n(out, 'role="status"')).toBe(1);
        }
      });
    }
  }

  it("error without updatedAt stays an error even when rows are shown (audit, outbox, privacy)", () => {
    const t = adminCopy.en;
    const out = html(ListStatus, { t, locale: "en", busy: false, failed: true, rows: 3, loading: "l", failedText: "f", empty: "e", count: "c", onRetry: end });
    expect(out).toContain('role="alert"');
  });
});

describe("focus and types", () => {
  it("Retry moves focus to the zone first; the zone is focusable and persists", () => {
    const src = read("components/admin/admin-state.tsx");
    expect(src).toContain("focusZone?.(); onRetry?.();");
    expect(src).toContain("tabIndex={-1}");
    expect(src).toContain('<InLive.Provider value={true}><div role="status">{live}</div></InLive.Provider>');
  });

  it("stale needs a locale (checked by tsc)", () => {
    // @ts-expect-error locale is required for kind="stale"
    const el = createElement(AdminState, { kind: "stale", t: adminCopy.en });
    expect(renderToStaticMarkup(el)).toContain('data-state="stale"');
  });
});

describe("tab wiring and copy", () => {
  it("list tabs use ListStatus; consent, health and publish use AdminZone", () => {
    for (const f of ["leads", "policies", "staff", "audit", "outbox", "privacy"]) expect(read(`components/admin/admin-${f}.tsx`), f).toContain("<ListStatus");
    for (const f of ["privacy", "health", "policy-publish", "overview"]) expect(read(`components/admin/admin-${f}.tsx`), f).toContain("<AdminZone");
  });

  it("the unused per-tab retry strings are gone; the overview one is still used", () => {
    for (const locale of LOCALES) {
      const t = adminCopy[locale] as unknown as Record<string, Record<string, unknown>>;
      for (const s of ["leads", "audit", "privacy", "outbox", "consent", "policies", "health", "staff"]) expect(t[s], `${locale} ${s}`).not.toHaveProperty("retry");
      expect(t.overview).toHaveProperty("retry");
    }
  });
});

describe("PR 67 lows", () => {
  it("Staff has one status region: its result line goes through the zone", () => {
    const t = adminCopy.en;
    const p = { t, locale: "en", busy: false, failed: false, rows: 2, loading: "l", failedText: "f", empty: "e", count: "2 shown", onRetry: end };
    const out = html(ListStatus, { ...p, note: "Sam is disabled." });
    expect(n(out, 'role="status"')).toBe(1);
    expect(out).toContain("2 shown");
    expect(out).toContain('<p class="admin-status">Sam is disabled.</p>');
    expect(html(ListStatus, { ...p, note: "" })).not.toContain("Sam");
    const src = read("components/admin/admin-staff.tsx");
    expect(src).toContain("note={note}");
    expect(src).not.toContain('role="status"');
  });

  it("the zone has a visible focus ring from --accent, which the dark block sets too", () => {
    const css = read("app/admin/admin.css");
    expect(css).toContain(".admin-state-zone:focus-visible{outline:3px solid var(--accent)");
    expect(css.slice(css.indexOf("@media (prefers-color-scheme:dark)"))).toContain("--accent:");
  });
});
