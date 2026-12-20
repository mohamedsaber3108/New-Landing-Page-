// PR 35 lows: a 403 reads as "no permission" (not as a failed load), and a filter that
// differs from the applied list says so. Props in, markup out.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { adminCopy } from "@/lib/admin/copy";
import { ListStatus } from "@/components/admin/admin-state";

const base = (locale: "en" | "ar", over: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(ListStatus, {
    t: adminCopy[locale], locale, busy: false, failed: false, rows: 0,
    loading: "LOADING", failedText: "FAILED-TEXT", empty: "EMPTY", count: "COUNT", onRetry: () => {}, ...over,
  } as never));

describe("403 is shown as no permission (PR 35 low)", () => {
  it.each(["en", "ar"] as const)("failed + forbidden says the role has no permission, with no retry button (%s)", (locale) => {
    const html = base(locale, { failed: true, forbidden: true });
    expect(html).toContain('data-state="forbidden"');
    expect(html).toContain(adminCopy[locale].states.forbidden);
    expect(html).not.toContain("FAILED-TEXT");
    expect(html).not.toContain(adminCopy[locale].states.retry);
  });

  it("failed without forbidden is still the retryable error", () => {
    const html = base("en", { failed: true });
    expect(html).toContain('data-state="error"');
    expect(html).toContain("FAILED-TEXT");
    expect(html).toContain(adminCopy.en.states.retry);
  });
});

describe("a filter changed but not applied says so (PR 35 low)", () => {
  it.each(["en", "ar"] as const)("the note is said in the status region (%s)", (locale) => {
    const text = adminCopy[locale].states.filtersPending;
    expect(text.length).toBeGreaterThan(10);
    expect(base(locale, { rows: 3, note: text })).toContain(text);
    expect(base(locale, { rows: 3 })).not.toContain(text);
  });

  it("the Arabic note is Arabic", () => {
    expect(adminCopy.ar.states.filtersPending).toMatch(/[\u0600-\u06FF]/);
    expect(adminCopy.ar.states.filtersPending).not.toMatch(/[A-Za-z]{3,}/);
  });
});
