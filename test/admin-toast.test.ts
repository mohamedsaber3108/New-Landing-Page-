// LM-SHR-03: the admin toast. Props-driven markup and a pure reducer (no DOM
// here), CSS text for reduced motion and logical properties, EN/AR copy, and
// the source wiring of the screens that use it.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminToastView, TOAST_MAX, TOAST_MIN_MS, toastReducer, type ToastState } from "@/components/admin/ui/admin-toast";
import { toastCopy } from "@/lib/admin/toast-copy";

const read = (p: string) => readFileSync(p, "utf8");
const base: ToastState = { next: 1, items: [] };
const show = (s: ToastState, kind: "success" | "error", text: string) => toastReducer(s, { type: "show", kind, text });
const view = (items: ToastState["items"], locale: "en" | "ar" = "en") =>
  renderToStaticMarkup(createElement(AdminToastView, { items, copy: toastCopy[locale], onClose: () => {} }));

describe("toast reducer", () => {
  it("adds, closes, replaces the same text and ignores blank text", () => {
    let s = show(base, "success", "Saved");
    expect(s.items).toEqual([{ id: 1, kind: "success", text: "Saved" }]);
    s = show(s, "error", "Failed");
    expect(s.items.map((i) => i.id)).toEqual([1, 2]);
    s = show(s, "success", "Saved");
    expect(s.items.map((i) => i.text)).toEqual(["Failed", "Saved"]);
    expect(s.items[1].id).toBe(3);
    s = toastReducer(s, { type: "close", id: 2 });
    expect(s.items.map((i) => i.text)).toEqual(["Saved"]);
    expect(show(base, "success", "   ")).toBe(base);
  });

  it("keeps only the newest few", () => {
    let s = base;
    for (let i = 0; i < TOAST_MAX + 2; i++) s = show(s, "success", `Done ${i}`);
    expect(s.items).toHaveLength(TOAST_MAX);
    expect(s.items[TOAST_MAX - 1].text).toBe(`Done ${TOAST_MAX + 1}`);
  });
});

describe("toast markup", () => {
  it("a success is role=status, polite, with its text, a kind word and a labelled close button", () => {
    const out = view([{ id: 1, kind: "success", text: "Exported 12 leads" }]);
    expect(out).toContain('role="status"');
    expect(out).toContain('aria-live="polite"');
    expect(out).toContain("Exported 12 leads");
    expect(out).toContain(">Done<");
    expect(out).toContain('<button type="button" class="admin-toast-close" aria-label="Close message">');
  });

  it("an error is role=alert and says Problem in words", () => {
    const out = view([{ id: 2, kind: "error", text: "The export failed." }]);
    expect(out).toContain('role="alert"');
    expect(out).not.toContain('role="status"');
    expect(out).toContain(">Problem<");
  });

  it("is Arabic when given Arabic copy", () => {
    const out = view([{ id: 1, kind: "success", text: "تم تغيير الدور" }], "ar");
    expect(out).toContain('aria-label="إغلاق الرسالة"');
    expect(out).toContain(">تم<");
  });

  it("an idle area has no role, so the page gets no extra live region", () => {
    const out = view([]);
    expect(out).toBe('<div class="admin-toasts"></div>');
  });

  it("closes by keyboard: a real button (Enter, Space), and the reducer removes the toast", () => {
    const src = read("components/admin/ui/admin-toast.tsx");
    expect(src).toContain('<button type="button" className="admin-toast-close"');
    expect(src).toContain("onClick={() => onClose(id)}");
    const s = toastReducer(show(base, "success", "A"), { type: "close", id: 1 });
    expect(s.items).toHaveLength(0);
  });

  it("stays at least 6 s, waits while hovered or focused, and an error stays until closed", () => {
    expect(TOAST_MIN_MS).toBeGreaterThanOrEqual(6000);
    const src = read("components/admin/ui/admin-toast.tsx");
    expect(src).toContain("onMouseEnter");
    expect(src).toContain("onMouseLeave");
    expect(src).toContain("onFocus");
    expect(src).toContain("onBlur");
    expect(src).toContain("const hold = hover || focus || error;");
  });
});

describe("toast css", () => {
  const css = read("app/admin/admin.css");
  const part = css.slice(css.indexOf("/* Toasts (LM-SHR-03)"));
  it("is off under reduced motion and uses logical properties only", () => {
    expect(part).toContain("@media (prefers-reduced-motion:reduce){.admin-toast{animation:none}}");
    expect(part).toContain("inset-inline-end:16px");
    expect(part).not.toMatch(/(^|[;{\s])(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right):/);
  });
  it("has a dark rule and uses the admin variables", () => {
    expect(part).toContain("prefers-color-scheme:dark");
    expect(part).toContain("var(--paper)");
    expect(part).toContain("var(--ink)");
  });
});

describe("toast copy and wiring", () => {
  it("EN and AR have the same keys and Arabic text", () => {
    expect(Object.keys(toastCopy.ar).sort()).toEqual(Object.keys(toastCopy.en).sort());
    for (const v of Object.values(toastCopy.ar)) expect(v).toMatch(/[\u0600-\u06ff]/);
    for (const v of Object.values(toastCopy.en)) expect(v.trim()).not.toBe("");
  });

  it("the shell has one provider inside .admin-app; the four screens use the hook", () => {
    const app = read("components/admin/admin-app.tsx");
    expect(app).toContain("<AdminToastProvider locale={locale}>");
    expect(app).toContain("</AdminToastProvider>");
    for (const f of ["staff", "leads", "policy-publish", "staff-invite"]) {
      const src = read(`components/admin/admin-${f}.tsx`);
      expect(src, f).toContain("useAdminToast()");
      expect(src, f).toContain("toast.success(");
    }
    expect(read("components/admin/admin-leads.tsx")).toContain("toast.error(L.exportFailed)");
  });

  it("the lead status note stays (the e2e reads it) and sonner is not used", () => {
    expect(read("components/admin/admin-leads.tsx")).toContain('className="admin-lead-note" role="status"');
    for (const f of ["admin-toast.tsx", "admin-staff.tsx", "admin-leads.tsx"]) {
      expect(read(f === "admin-toast.tsx" ? `components/admin/ui/${f}` : `components/admin/${f}`)).not.toContain("sonner");
    }
  });
});
