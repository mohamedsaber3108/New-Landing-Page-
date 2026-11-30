// LM-NF-21: /status shows diagnosis steps and a support channel per platform,
// in Arabic and English, and never claims a live "operational" status.
import { describe, expect, it } from "vitest";
import { siteCopy } from "@/lib/copy";
import { products } from "@/data/products";
import { statusSupportHref } from "@/components/status-help";

const BADGE = /\b(all systems|operational|up and running|no issues)\b|يعمل بشكل طبيعي|جميع الأنظمة/i;

describe("status page fallback (LM-NF-21)", () => {
  for (const locale of ["en", "ar"] as const) {
    const h = siteCopy[locale].page.statusHelp;
    it(`${locale}: has ordered steps and a support section`, () => {
      expect(h.steps.length).toBeGreaterThanOrEqual(4);
      expect(h.steps.every((s) => s.trim().length > 10)).toBe(true);
      expect(h.supportHeading.trim()).not.toBe("");
      expect(h.emailSubject.trim()).not.toBe("");
    });
    it(`${locale}: claims no live status`, () => {
      const text = [h.stepsHeading, ...h.steps, h.supportHeading, h.supportNote].join(" ");
      expect(text).not.toMatch(BADGE);
      const sections = siteCopy[locale].page.sections.status ?? [];
      for (const s of sections) expect(`${s.title} ${s.body}`.replace(/does not assert an operational status/, "")).not.toMatch(BADGE);
    });
  }

  it("en and ar have the same number of steps", () => {
    expect(siteCopy.ar.page.statusHelp.steps.length).toBe(siteCopy.en.page.statusHelp.steps.length);
  });

  it("builds one support mail link per platform with the platform named", () => {
    for (const p of products) {
      const href = statusSupportHref(siteCopy.en.page.statusHelp.emailSubject, p.name);
      expect(href.startsWith("mailto:support@usamif.com?subject=")).toBe(true);
      expect(decodeURIComponent(href.split("subject=")[1])).toBe(`Access problem: ${p.name}`);
    }
    const ar = statusSupportHref(siteCopy.ar.page.statusHelp.emailSubject, products[0].arabicName);
    expect(decodeURIComponent(ar.split("subject=")[1])).toContain(products[0].arabicName);
  });
});
