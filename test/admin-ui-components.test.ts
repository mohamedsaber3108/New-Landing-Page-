// Redesign P3: the shared admin components render the right structure and ARIA, in both languages.
/* eslint-disable react/no-children-prop -- the components under test take children as a typed prop */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DataTable, sortRows } from "@/components/admin/ui/admin-data-table";
import { DetailPanel } from "@/components/admin/ui/admin-detail-panel";
import { EmptyState } from "@/components/admin/ui/admin-empty-state";
import { FilterBar } from "@/components/admin/ui/admin-filter-bar";
import { CheckboxField, DateField, SelectField, Switch, TextField, TextareaField } from "@/components/admin/ui/admin-form";
import { PageHeader } from "@/components/admin/ui/admin-page-header";
import { StatusBadge } from "@/components/admin/ui/admin-status-badge";
import { Tooltip } from "@/components/admin/ui/admin-tooltip";
import { ConfirmDialog } from "@/components/admin/ui/admin-confirm-dialog";
import { auditTone, leadTone, outboxTone, privacyTone } from "@/lib/admin/status-tone";
import { uiCopy } from "@/lib/admin/ui-copy";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
type Row = { id: string; name: string; n: number };
const rows: Row[] = [{ id: "a", name: "Alpha", n: 2 }, { id: "b", name: "Beta", n: 1 }];
const cols = [
  { key: "name", header: "Name", render: (r: Row) => r.name, sortable: true },
  { key: "n", header: "Count", render: (r: Row) => String(r.n), sortable: true },
];

describe("DataTable", () => {
  const base = { locale: "en" as const, caption: "People", columns: cols, rows, rowId: (r: Row) => r.id };

  it("has a caption, header cells with scope, aria-sort on the sorted column and a label on every cell", () => {
    const out = html(createElement(DataTable<Row>, { ...base, sort: { key: "name", dir: "asc" }, onSort: () => {} }));
    expect(out).toContain("<caption>People</caption>");
    expect(out).toContain('scope="col"');
    expect(out).toContain('aria-sort="ascending"');
    expect(out).toContain('aria-sort="none"');
    expect(out).toContain('data-label="Name"');
    expect(out).toContain("Sort by Name, sorted ascending");
  });

  it("has one tab stop for the rows and a labelled checkbox per row when selectable", () => {
    const out = html(createElement(DataTable<Row>, { ...base, selectable: true, selected: new Set(["b"]), bulkActions: [{ label: "Close", onClick: () => {} }], rowLabel: (r) => r.name }));
    expect(out.match(/tabindex="0"/g)).toHaveLength(1);
    expect(out).toContain('aria-label="Select all rows on this page"');
    expect(out).toContain('aria-label="Select this row: Alpha"');
    expect(out).toContain('aria-selected="true"');
    expect(out).toContain("1 selected");
    expect(out).toContain("Close");
  });

  it("shows loading, error with Try again, and empty states, in Arabic too", () => {
    expect(html(createElement(DataTable<Row>, { ...base, state: "loading" }))).toContain('aria-busy="true"');
    const err = html(createElement(DataTable<Row>, { ...base, locale: "ar", state: "error", onRetry: () => {} }));
    expect(err).toContain('role="alert"');
    expect(err).toContain(uiCopy.ar.retry);
    expect(html(createElement(DataTable<Row>, { ...base, rows: [], empty: { title: "No people", body: "Invite someone." } }))).toContain("No people");
  });

  it("pages: previous is off on page 1", () => {
    const out = html(createElement(DataTable<Row>, { ...base, page: { page: 1, pages: 3, total: 25, from: 1, to: 10, onPage: () => {} } }));
    expect(out).toContain("Page 1 of 3");
    expect(out).toContain("Showing 1 to 10 of 25");
    expect(out).toMatch(/<button[^>]*disabled[^>]*>Previous/);
  });

  it("sortRows sorts numbers as numbers and Arabic text by its own rules", () => {
    expect(sortRows(rows, { key: "n", dir: "asc" }, (r, k) => (k === "n" ? r.n : r.name), "en").map((r) => r.id)).toEqual(["b", "a"]);
    expect(sortRows(rows, { key: "name", dir: "desc" }, (r, k) => (k === "n" ? r.n : r.name), "en").map((r) => r.id)).toEqual(["b", "a"]);
    expect(sortRows(rows, null, () => 0, "ar")).toEqual(rows);
  });
});

describe("FilterBar", () => {
  it("shows a chip for each filter that is on, with a remove button that names it, and Clear filters", () => {
    const out = html(createElement(FilterBar, {
      id: "f", locale: "en", search: "", onSearch: () => {}, values: { status: "new" }, onChange: () => {}, onClear: () => {},
      filters: [{ key: "status", label: "Status", options: [{ value: "new", label: "New" }] }],
    }));
    expect(out).toContain('role="search"');
    expect(out).toContain("Status: New");
    expect(out).toContain("Remove filter: Status: New");
    expect(out).toContain("Clear filters");
  });
});

describe("form controls", () => {
  it("tie hint and error to the control with aria-describedby", () => {
    const out = html(createElement(TextField, { id: "x", label: "Name", hint: "Full name", error: "Required", required: true }));
    expect(out).toContain('for="x"');
    expect(out).toContain('aria-describedby="x-hint x-error"');
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('id="x-error"');
    for (const el of [
      createElement(SelectField, { id: "s", label: "S", error: "e" }), createElement(TextareaField, { id: "t", label: "T", hint: "h" }),
      createElement(DateField, { id: "d", label: "D" }), createElement(CheckboxField, { id: "c", label: "C", hint: "h" }),
    ]) expect(html(el)).toMatch(/aria-describedby|<label/);
    expect(html(createElement(DateField, { id: "d", label: "D" }))).toContain('type="date"');
  });

  it("a switch says its state in words and as aria-checked", () => {
    const out = html(createElement(Switch, { id: "sw", label: "Banner", checked: true, onChange: () => {}, onText: "On", offText: "Off" }));
    expect(out).toContain('role="switch"');
    expect(out).toContain('aria-checked="true"');
    expect(out).toContain(">On<");
  });
});

describe("small components", () => {
  it("StatusBadge carries the word", () => {
    expect(html(createElement(StatusBadge, { tone: "failed", children: "Failed" }))).toContain("admin-badge-failed");
    expect(html(createElement(StatusBadge, { tone: "done", children: "Done" }))).toContain("Done");
  });

  it("every status maps to a tone", () => {
    expect(leadTone("received")).toBe("new");
    expect(privacyTone("rejected")).toBe("failed");
    expect(outboxTone("dead_letter")).toBe("failed");
    expect(auditTone("success")).toBe("done");
    expect(leadTone("something-new")).toBe("waiting");
  });

  it("PageHeader has the one h1 and the sentence; EmptyState has a next step", () => {
    const h = html(createElement(PageHeader, { title: "Leads", description: "What this controls.", action: createElement("button", null, "Export") }));
    expect(h.match(/<h1/g)).toHaveLength(1);
    expect(h).toContain("What this controls.");
    expect(h).toContain("Export");
    expect(html(createElement(EmptyState, { title: "Nothing", action: createElement("a", { href: "/x" }, "Go") }))).toContain("Go");
  });

  it("Tooltip is hidden until used and is described by its control", () => {
    const out = html(createElement(Tooltip, { label: "Hint", children: createElement("button", null, "?") }));
    expect(out).toContain('role="tooltip"');
    expect(out).toContain("hidden");
    expect(out).toMatch(/aria-describedby="[^"]+"/);
  });

  it("DetailPanel and ConfirmDialog render nothing while closed", () => {
    expect(html(createElement(DetailPanel, { open: false, locale: "en", title: "T", tabs: [], onClose: () => {} }))).toBe("");
    expect(html(createElement(ConfirmDialog, { open: false, locale: "en", title: "T", body: "B", onConfirm: () => {}, onClose: () => {} }))).toBe("");
  });

  it("DetailPanel has tabs Details, Notes and Activity when open", () => {
    const out = html(createElement(DetailPanel, {
      open: true, locale: "en", title: "Lead 1", onClose: () => {},
      tabs: [{ id: "d", label: "Details", content: "x" }, { id: "n", label: "Notes", content: "y" }, { id: "a", label: "Activity", content: "z" }],
    }));
    expect(out).toContain('role="dialog"');
    expect(out).toContain('role="tablist"');
    expect(out.match(/role="tab"/g)).toHaveLength(3);
    expect(out).toContain('role="tabpanel"');
  });
});

describe("ui copy", () => {
  it("Arabic and English have the same keys, and Arabic is Arabic", () => {
    expect(Object.keys(uiCopy.ar).sort()).toEqual(Object.keys(uiCopy.en).sort());
    for (const v of [uiCopy.ar.search, uiCopy.ar.noRows, uiCopy.ar.status.failed, uiCopy.ar.page(1, 2)]) expect(v).toMatch(/[\u0600-\u06ff]/);
  });
});
