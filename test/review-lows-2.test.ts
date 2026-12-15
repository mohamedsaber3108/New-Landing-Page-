// R20 second round: review lows from PR 70, 71, 73, 85 and 88 (pure helpers).
import { describe, expect, it } from "vitest";
import { formatReviewed } from "@/components/product-facts";
import { TOAST_MAX, capToasts, toastReducer, type Toast } from "@/components/admin/ui/admin-toast";
import { ignoreMacCtrlK, normalizeQuery } from "@/lib/admin/palette";
import { cleanReason, reasonOk } from "@/lib/admin/reason";
import { reasonSchema } from "@/lib/api/reason";

describe("formatReviewed (PR 85 low)", () => {
  it("shows a real date, and leaves a day that does not exist as given", () => {
    expect(formatReviewed("2026-02-28", "en")).toContain("2026");
    expect(formatReviewed("2026-02-28", "en")).not.toBe("2026-02-28");
    for (const bad of ["2026-02-31", "2026-04-31", "2026-01-00", "2025-02-29"]) expect(formatReviewed(bad, "en"), bad).toBe(bad);
    expect(formatReviewed("2024-02-29", "en")).not.toBe("2024-02-29"); // leap year
  });
});

describe("toasts (PR 73 low): an error stays until closed", () => {
  const t = (id: number, kind: Toast["kind"]): Toast => ({ id, kind, text: `t${id}` });
  it("newer toasts push out the oldest success, not the error", () => {
    let s = { next: 1, items: [] as Toast[] };
    s = toastReducer(s, { type: "show", kind: "error", text: "Could not save" });
    for (const x of ["a", "b", "c", "d"]) s = toastReducer(s, { type: "show", kind: "success", text: x });
    expect(s.items).toHaveLength(TOAST_MAX);
    expect(s.items.map((i) => i.text)).toEqual(["Could not save", "c", "d"]);
  });
  it("when all are errors, the oldest error goes", () => {
    expect(capToasts([t(1, "error"), t(2, "error"), t(3, "error"), t(4, "error")]).map((i) => i.id)).toEqual([2, 3, 4]);
  });
});

describe("palette (PR 71 lows)", () => {
  it("alef maqsura and ya, ta marbuta and ha match", () => {
    expect(normalizeQuery("مستوى")).toBe(normalizeQuery("مستوي"));
    expect(normalizeQuery("الخصوصية")).toBe(normalizeQuery("الخصوصيه"));
  });
  it("Mac Ctrl+K in a text field is left to the system; Cmd+K and other platforms still open", () => {
    const input = { tagName: "INPUT", type: "text" } as unknown as EventTarget;
    const area = { tagName: "TEXTAREA" } as unknown as EventTarget;
    const box = { tagName: "INPUT", type: "checkbox" } as unknown as EventTarget;
    expect(ignoreMacCtrlK({ ctrlKey: true, metaKey: false, target: input }, "MacIntel")).toBe(true);
    expect(ignoreMacCtrlK({ ctrlKey: true, metaKey: false, target: area }, "MacIntel")).toBe(true);
    expect(ignoreMacCtrlK({ ctrlKey: true, metaKey: false, target: box }, "MacIntel")).toBe(false);
    expect(ignoreMacCtrlK({ ctrlKey: false, metaKey: true, target: input }, "MacIntel")).toBe(false);
    expect(ignoreMacCtrlK({ ctrlKey: true, metaKey: false, target: input }, "Win32")).toBe(false);
  });
});

describe("reason (PR 70 low): control characters", () => {
  it("become one space, and the length is judged on the cleaned text", () => {
    expect(cleanReason("line one\nline two\t\u001b[31m")).toBe("line one line two [31m");
    expect(reasonOk("\n\n\n\nab\n")).toBe(false);
    expect(reasonSchema.parse("  fix\r\ntypo  ")).toBe("fix typo");
    expect(reasonSchema.safeParse("\u0000\u0000\u0000\u0000\u0000ab").success).toBe(false);
  });
});
