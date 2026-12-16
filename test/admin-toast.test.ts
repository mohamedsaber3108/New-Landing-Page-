// LM-SHR-03: the admin toast. Props-driven markup and pure functions (no DOM
// here), fake timers for the 6 s minimum and the hover/focus pause, CSS text for
// reduced motion and logical properties, EN/AR copy, and the source wiring.
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminToastView, TOAST_MAX, TOAST_MIN_MS, holdsToast, scheduleClose, toastReducer, type ToastState } from "@/components/admin/ui/admin-toast";
import { toastCopy } from "@/lib/admin/toast-copy";

const read = (p: string) => readFileSync(p, "utf8");
const base: ToastState = { next: 1, items: [] };
const show = (s: ToastState, kind: "success" | "error", text: string) => toastReducer(s, { type: "show", kind, text });
const view = (items: ToastState["items"], locale: "en" | "ar" = "en") =>
  renderToStaticMarkup(createElement(AdminToastView, { items, copy: toastCopy[locale], onClose: () => {} }));
const roles = (html: string) => (html.match(/role="/g) ?? []).length;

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

  it("clear removes every toast (session end) and leaves an empty state untouched", () => {
    let s = show(show(base, "success", "Role changed"), "error", "Export failed");
    s = toastReducer(s, { type: "clear" });
    expect(s.items).toEqual([]);
    expect(toastReducer(base, { type: "clear" })).toBe(base);
    expect(show(s, "success", "Next").items).toHaveLength(1);
  });
});

describe("toast timer (pure, fake timers)", () => {
  afterEach(() => vi.useRealTimers());

  it("a success closes at 6 s and not before", () => {
    vi.useFakeTimers();
    const close = vi.fn();
    scheduleClose(holdsToast(false, false, "success"), close);
    vi.advanceTimersByTime(TOAST_MIN_MS - 1);
    expect(close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("the minimum is at least 6 s", () => {
    expect(TOAST_MIN_MS).toBeGreaterThanOrEqual(6000);
  });

  it("hover or focus holds it, an error always holds it", () => {
    expect(holdsToast(true, false, "success")).toBe(true);
    expect(holdsToast(false, true, "success")).toBe(true);
    expect(holdsToast(false, false, "error")).toBe(true);
    expect(holdsToast(false, false, "success")).toBe(false);
    vi.useFakeTimers();
    const close = vi.fn();
    scheduleClose(holdsToast(true, false, "success"), close);
    scheduleClose(holdsToast(false, false, "error"), close);
    vi.advanceTimersByTime(TOAST_MIN_MS * 10);
    expect(close).not.toHaveBeenCalled();
  });

  it("pausing cancels the timer and releasing starts a full 6 s again", () => {
    vi.useFakeTimers();
    const close = vi.fn();
    const cancel = scheduleClose(false, close);
    vi.advanceTimersByTime(4000);
    cancel(); // pointer enters: the effect cleans up
    vi.advanceTimersByTime(TOAST_MIN_MS * 2);
    expect(close).not.toHaveBeenCalled();
    scheduleClose(false, close); // pointer leaves: a new timer
    vi.advanceTimersByTime(TOAST_MIN_MS - 1);
    expect(close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("toast markup", () => {
  it("idle: two live regions, mounted and empty", () => {
    const out = view([]);
    expect(out).toContain('<div class="admin-toasts-polite" role="status" aria-live="polite"></div>');
    expect(out).toContain('<div class="admin-toasts-alert" role="alert"></div>');
    expect(roles(out)).toBe(2);
  });

  it("a success sits inside the status region, has no role of its own, a kind word and a labelled close button", () => {
    const out = view([{ id: 1, kind: "success", text: "Exported 12 leads" }]);
    const polite = out.slice(out.indexOf('role="status"'), out.indexOf('role="alert"'));
    expect(polite).toContain("Exported 12 leads");
    expect(out.slice(out.indexOf('role="alert"'))).not.toContain("Exported 12 leads");
    expect(roles(out)).toBe(2);
    expect(out).toContain(">Done<");
    expect(out).toContain('<button type="button" class="admin-toast-close" aria-label="Close message">');
  });

  it("an error sits inside the alert region, has no role of its own and says Problem in words", () => {
    const out = view([{ id: 2, kind: "error", text: "The export failed." }]);
    expect(out.slice(out.indexOf('role="alert"'))).toContain("The export failed.");
    expect(out.slice(0, out.indexOf('role="alert"'))).not.toContain("The export failed.");
    expect(roles(out)).toBe(2);
    expect(out).toContain(">Problem<");
  });

  it("is Arabic when given Arabic copy", () => {
    const out = view([{ id: 1, kind: "success", text: "تم تغيير الدور" }], "ar");
    expect(out).toContain('aria-label="إغلاق الرسالة"');
    expect(out).toContain(">تم<");
  });

  it("closes by keyboard: a real button (Enter, Space), and the reducer removes the toast", () => {
    const src = read("components/admin/ui/admin-toast.tsx");
    expect(src).toContain('<button type="button" className="admin-toast-close"');
    expect(src).toContain("onClose(id);");
    expect(src).toContain("focusAfterClose(e.currentTarget)"); // R20 (PR 73 low): focus is moved, never lost
    const s = toastReducer(show(base, "success", "A"), { type: "close", id: 1 });
    expect(s.items).toHaveLength(0);
  });

  it("hover and focus handlers feed the hold", () => {
    const src = read("components/admin/ui/admin-toast.tsx");
    for (const h of ["onMouseEnter", "onMouseLeave", "onFocus", "onBlur"]) expect(src).toContain(h);
    expect(src).toContain("holdsToast(hover, focus, kind)");
    expect(src).toContain("scheduleClose(hold,");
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

  it("the shell has one provider inside .admin-app, cleared when no one is signed in; the four screens use the hook", () => {
    const app = read("components/admin/admin-app.tsx");
    expect(app).toContain("<AdminToastProvider locale={locale} active={user !== null}>");
    expect(app).toContain("</AdminToastProvider>");
    // endSession (sign-out, idle end, 401) sets the user to null, which clears the toasts.
    expect(app).toMatch(/const endSession = useCallback\(\(message: string\) => \{[^}]*setUser\(null\);/);
    const src = read("components/admin/ui/admin-toast.tsx");
    expect(src).toContain('if (!active) dispatch({ type: "clear" });');
    for (const f of ["staff", "leads", "policy-publish", "staff-invite"]) {
      const s = read(`components/admin/admin-${f}.tsx`);
      expect(s, f).toContain("useAdminToast()");
      expect(s, f).toContain("toast.success(");
    }
    expect(read("components/admin/admin-leads.tsx")).toContain("toast.error(L.exportFailed)");
  });

  it("leads: the export progress note is cleared before any result toast, so one message is announced once", () => {
    const leads = read("components/admin/admin-leads.tsx");
    expect(leads).toMatch(/setExportNote\(""\);\s*if \(r\.kind === "limited"\)/);
    expect(leads).not.toMatch(/setExportNote\([^)]*(exportDone|exportTruncated|exportFailed|exportLimited)/);
  });

  it("the lead status note stays (the e2e reads it)", () => {
    expect(read("components/admin/admin-leads.tsx")).toContain('className="admin-lead-note" role="status"');
  });

  it("sonner is not used anywhere in components/ or app/", () => {
    const files = ["components", "app"].flatMap((dir) =>
      (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(ts|tsx|js|jsx|mjs|css)$/.test(f)).map((f) => `${dir}/${f}`),
    );
    expect(files.length).toBeGreaterThan(20);
    // components/ui/sonner.tsx is the vendored shadcn wrapper; nothing imports it.
    const VENDORED = "components/ui/sonner.tsx";
    const hits = files.filter((f) => f !== VENDORED && read(f).toLowerCase().includes("sonner"));
    expect(hits).toEqual([]);
  });
});
