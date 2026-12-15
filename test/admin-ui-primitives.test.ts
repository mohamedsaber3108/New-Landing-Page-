// LM-SHR-02: admin UI primitives render the right role, name, state and dir,
// and nothing imports the old components/admin/modal path.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AdminButton } from "@/components/admin/ui/admin-button";
import { AdminSelect } from "@/components/admin/ui/admin-select";
import { AdminDialog } from "@/components/admin/ui/admin-dialog";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("AdminButton", () => {
  it("is a button with its name, type button by default and the old classes", () => {
    const out = html(createElement(AdminButton, null, "Save"));
    expect(out).toContain('<button type="button" class="admin-button"');
    expect(out).toContain(">Save</button>");
  });

  it("maps each variant to the existing class", () => {
    expect(html(createElement(AdminButton, { variant: "secondary" }, "x"))).toContain('class="admin-button secondary"');
    expect(html(createElement(AdminButton, { variant: "danger" }, "x"))).toContain('class="admin-button danger"');
    expect(html(createElement(AdminButton, { variant: "link" }, "x"))).toContain('class="admin-link-button"');
  });

  it("keeps submit, disabled, extra class and dir", () => {
    const out = html(createElement(AdminButton, { type: "submit", disabled: true, className: "extra", dir: "rtl" }, "حفظ"));
    expect(out).toContain('type="submit"');
    expect(out).toContain("disabled");
    expect(out).toContain('class="admin-button extra"');
    expect(out).toContain('dir="rtl"');
  });
});

describe("AdminSelect", () => {
  it("links the label, and shows no error wiring when there is no error", () => {
    const out = html(createElement(AdminSelect, { id: "s", label: "Result", defaultValue: "" }, createElement("option", { value: "" }, "All")));
    expect(out).toContain('<label for="s">Result</label>');
    expect(out).toContain('<select id="s"');
    expect(out).not.toContain("aria-invalid");
    expect(out).not.toContain("admin-error");
  });

  it("links the error as text with aria-invalid and aria-describedby, and passes dir and disabled", () => {
    const out = html(createElement(AdminSelect, { id: "s", label: "الحالة", error: "اختر قيمة", dir: "rtl", disabled: true, defaultValue: "" }));
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('aria-describedby="s-error"');
    expect(out).toContain('<p id="s-error" class="admin-error">اختر قيمة</p>');
    expect(out).toContain('dir="rtl"');
    expect(out).toContain("disabled");
  });

  it("keeps a caller's aria-describedby and adds the error id after it", () => {
    const hint = html(createElement(AdminSelect, { id: "s", label: "Result", "aria-describedby": "s-hint", defaultValue: "" }));
    expect(hint).toContain('aria-describedby="s-hint"');
    const both = html(createElement(AdminSelect, { id: "s", label: "Result", "aria-describedby": "s-hint", error: "Pick one", defaultValue: "" }));
    expect(both).toContain('aria-describedby="s-hint s-error"');
    expect(both).toContain('aria-invalid="true"');
  });
});

describe("AdminDialog", () => {
  const props = { onClose: () => {}, labelId: "h", describedById: "d", children: null };

  it("renders nothing when closed", () => {
    expect(html(createElement(AdminDialog, { ...props, open: false }, "x"))).toBe("");
  });

  it("is a modal dialog labelled and described by ids", () => {
    const out = html(createElement(AdminDialog, { ...props, open: true }, createElement("h2", { id: "h" }, "T")));
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="true"');
    expect(out).toContain('aria-labelledby="h"');
    expect(out).toContain('aria-describedby="d"');
  });

  it("can be an alertdialog", () => {
    expect(html(createElement(AdminDialog, { ...props, open: true, role: "alertdialog" }, "x"))).toContain('role="alertdialog"');
  });
});

describe("old modal path", () => {
  it("is gone, and no admin component imports it", () => {
    const root = process.cwd();
    expect(existsSync(join(root, "components/admin/modal.tsx"))).toBe(false);
    for (const dir of ["components/admin", "components/admin/ui", "app/admin"]) {
      const full = join(root, dir);
      if (!existsSync(full)) continue;
      for (const f of readdirSync(full).filter((n) => n.endsWith(".tsx") || n.endsWith(".ts"))) {
        const src = readFileSync(join(full, f), "utf8");
        expect(src, `${dir}/${f}`).not.toMatch(/from\s+["'][^"']*\/modal["']/);
      }
    }
  });
});
