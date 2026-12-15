// PR 34 lows L5 and L6: the lead status notes.
import { describe, expect, it } from "vitest";
import { adminCopy } from "@/lib/admin/copy";

describe("lead status notes (PR 34 L5, L6)", () => {
  it("L5: the Arabic saved note keeps the Latin reference in a bidi isolate", () => {
    const ar = adminCopy.ar.leads.saved("USAM-AB12CD", "مفروز");
    expect(ar.startsWith("\u2068USAM-AB12CD\u2069")).toBe(true);
    expect(adminCopy.en.leads.saved("USAM-AB12CD", "Triaged")).toBe("USAM-AB12CD: status is now Triaged.");
  });

  it("L6: saving the same status has its own short note in both languages", () => {
    for (const l of ["en", "ar"] as const) {
      const t = adminCopy[l].leads;
      expect(t.noChange.length).toBeGreaterThan(5);
      expect(t.noChange).not.toBe(t.saveFailed);
    }
    expect(adminCopy.ar.leads.noChange).toMatch(/[\u0600-\u06FF]/);
  });
});
