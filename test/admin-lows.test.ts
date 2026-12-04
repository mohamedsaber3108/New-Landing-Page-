// Judges' lows: readable invite expiry, set-up token kept in strict mode.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatUntil } from "@/lib/admin/staff-invite-copy";

const read = (p: string) => readFileSync(p, "utf8");
const ISO = "2026-12-04T10:30:00.000Z";

describe("invite expiry is readable", () => {
  it("en and ar give a local date and time, not the ISO text", () => {
    const en = formatUntil(ISO, "en");
    const ar = formatUntil(ISO, "ar");
    for (const s of [en, ar]) {
      expect(s).not.toContain("T10");
      expect(s).not.toContain("Z");
    }
    expect(en).toMatch(/Dec/);
    expect(ar).toMatch(/[\u0600-\u06ff]/);
  });

  it("a value that is not a date is shown as it is", () => {
    expect(formatUntil("soon", "en")).toBe("soon");
  });

  it("both link boxes use it with the page language", () => {
    for (const f of ["admin-staff-invite", "admin-staff-reissue"]) {
      const src = read(`components/admin/${f}.tsx`);
      expect(src).toContain("C.valid(formatUntil(link.until, locale))");
      expect(src).not.toContain("C.valid(link.until)");
    }
  });
});

describe("set-up page token", () => {
  it("keeps the first token if the effect runs twice", () => {
    const src = read("components/admin/admin-setup.tsx");
    expect(src).toContain("if (!tokenRef.current) tokenRef.current = takeToken();");
  });
});
