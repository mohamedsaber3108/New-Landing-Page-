// LM-ADM-13: the reason rule, the guard copy (EN/AR parity) and the shared confirm step.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guardCopy } from "@/lib/admin/guard-copy";
import { REASON_MAX, REASON_MIN, reasonOk } from "@/lib/admin/reason";
import { exportReason, reasonSchema } from "@/lib/api/reason";

const read = (p: string) => readFileSync(p, "utf8");
const hdr = (v: string) => new Request("https://x.test", { headers: { "x-export-reason": v } });

describe("reason rule", () => {
  it("is 5 to 200 characters after trimming, on the screen and on the server", () => {
    expect([REASON_MIN, REASON_MAX]).toEqual([5, 200]);
    const cases: Array<[string, boolean]> = [
      ["", false], ["abcd", false], ["  abcd  ", false], ["abcde", true], ["  abcde  ", true],
      ["a".repeat(200), true], ["a".repeat(201), false],
    ];
    for (const [s, ok] of cases) {
      expect(reasonOk(s), JSON.stringify(s)).toBe(ok);
      expect(reasonSchema.safeParse(s).success, JSON.stringify(s)).toBe(ok);
    }
  });

  it("the export header is decoded, trimmed and checked; a broken or missing one is null", () => {
    expect(exportReason(hdr(encodeURIComponent("  weekly report ")))).toBe("weekly report");
    expect(exportReason(hdr(encodeURIComponent("سبب التقرير")))).toBe("سبب التقرير");
    for (const bad of ["", "abcd", "%E0%A4%A", encodeURIComponent("a".repeat(201))]) expect(exportReason(hdr(bad)), bad).toBeNull();
    expect(exportReason(new Request("https://x.test"))).toBeNull();
  });
});

describe("guard copy", () => {
  it("EN and AR have the same keys; the Arabic is Arabic; the change line names both sides", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(guardCopy.ar)).toEqual(keys(guardCopy.en));
    const a = guardCopy.ar;
    for (const v of [a.previewHeading, a.reasonLabel, a.reasonHint, a.cancel, a.person, a.status, a.role, a.policy, a.version, a.file, a.filters, a.rows, a.none, a.all, a.exportWhat, a.exportRows, a.count(3), a.change("x", "y")]) {
      expect(v).toMatch(/[\u0600-\u06ff]/);
    }
    expect(guardCopy.en.change("Admin", "Super Admin")).toBe("Admin → Super Admin");
    expect(guardCopy.ar.change("مدير", "مدير عام")).toBe("من مدير إلى مدير عام");
    expect(guardCopy.en.reasonHint).toContain("5 to 200");
    expect(guardCopy.ar.reasonHint).toContain("5");
  });
});

describe("shared confirm step", () => {
  const shared = read("components/admin/admin-reason-confirm.tsx");

  it("confirm is disabled until the reason is valid; focus moves in; Escape cancels", () => {
    expect(shared).toContain("disabled={!valid || saving}");
    expect(shared).toContain("onConfirm(cleanReason(reason))");
    expect(shared).toContain("box.current?.focus()");
    expect(shared).toContain('e.key === "Escape"');
  });

  it("staff, policy publish and leads export use it and send the reason", () => {
    for (const f of ["admin-staff", "admin-policy-publish", "admin-leads"]) expect(read(`components/admin/${f}.tsx`)).toContain("<ReasonConfirm");
    expect(read("components/admin/admin-policy-publish.tsx")).toContain("version, reason");
    expect(read("components/admin/admin-leads.tsx")).toContain('"x-export-reason"');
    expect(read("components/admin/admin-staff.tsx")).toContain("submit(row, why)");
  });
});
