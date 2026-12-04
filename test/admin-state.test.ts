// LM-ADM-10a / LM-SHR-05: the shared admin states kit. Rendered checks:
// role per kind, text (not colour) for every state, Retry only with onRetry,
// stale time, EN/AR copy, and the tabs that use it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminAudit } from "@/components/admin/admin-audit";
import { AdminHealth } from "@/components/admin/admin-health";
import { AdminConsent } from "@/components/admin/admin-privacy";
import { AdminState, type AdminStateKind } from "@/components/admin/admin-state";
import { adminCopy } from "@/lib/admin/copy";
import { leftoverLatin } from "../e2e/arabic-rule.mjs";

const KINDS: AdminStateKind[] = ["loading", "empty", "error", "forbidden", "stale"];
const render = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(AdminState, props as never));
const end = () => {};

describe("AdminState", () => {
  it("uses role=alert for error and role=status for the others", () => {
    for (const kind of KINDS) {
      const html = render({ kind, t: adminCopy.en });
      expect(html).toContain(`data-state="${kind}"`);
      expect(html).toContain(kind === "error" ? 'role="alert"' : 'role="status"');
      expect(html).toContain(adminCopy.en.states[kind]);
    }
  });

  it("shows Retry only for error or stale with onRetry", () => {
    expect(render({ kind: "error", t: adminCopy.en, onRetry: end })).toContain(adminCopy.en.states.retry);
    expect(render({ kind: "error", t: adminCopy.en })).not.toContain("<button");
    expect(render({ kind: "loading", t: adminCopy.en, onRetry: end })).not.toContain("<button");
  });

  it("stale shows the last update time in a time element", () => {
    const html = render({ kind: "stale", t: adminCopy.ar, locale: "ar", updatedAt: "2026-12-04T10:00:00Z" });
    expect(html).toContain(adminCopy.ar.states.lastUpdated);
    expect(html).toContain('dateTime="2026-12-04T10:00:00.000Z"');
    expect(render({ kind: "stale", t: adminCopy.en })).not.toContain("<time");
  });

  it("a given message replaces the default text", () => {
    expect(render({ kind: "empty", t: adminCopy.en, message: "No leads." })).toContain("No leads.");
  });

  it("has copy in both languages, and the Arabic is Arabic", () => {
    for (const k of Object.keys(adminCopy.en.states) as (keyof typeof adminCopy.en.states)[]) {
      expect(adminCopy.en.states[k], k).toBeTruthy();
      expect(adminCopy.ar.states[k], k).toMatch(/[\u0600-\u06ff]/);
      expect(leftoverLatin(adminCopy.ar.states[k]), k).toBe(false);
    }
  });
});

describe("tabs use AdminState", () => {
  it("show the loading state on first render, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const t = adminCopy[locale];
      expect(renderToStaticMarkup(createElement(AdminHealth, { t, onSessionEnd: end }))).toContain('data-state="loading"');
      expect(renderToStaticMarkup(createElement(AdminAudit, { t, locale, onSessionEnd: end }))).toContain('data-state="loading"');
      expect(renderToStaticMarkup(createElement(AdminConsent, { t, onSessionEnd: end }))).toContain('data-state="loading"');
    }
  });
});
