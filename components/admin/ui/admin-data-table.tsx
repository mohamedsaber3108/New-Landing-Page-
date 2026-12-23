"use client";

// The one table of the admin: sortable columns (aria-sort), a header that stays in view, row selection with
// a bulk action bar, pages, and the four states (loading skeleton, error with Try again, empty, ready).
// On a phone each row becomes a card (CSS: every cell carries its column name in data-label).
// Rows move with the arrow keys (one tab stop for the whole table).
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { AdminLocale } from "@/lib/admin/copy";
import { uiCopy } from "@/lib/admin/ui-copy";
import { AdminButton } from "./admin-button";
import { EmptyState } from "./admin-empty-state";

export type Column<T> = { key: string; header: string; render: (row: T) => ReactNode; sortable?: boolean; className?: string };
export type SortState = { key: string; dir: "asc" | "desc" } | null;

export type DataTableProps<T> = {
  locale: AdminLocale;
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowId: (row: T) => string;
  state?: "ready" | "loading" | "error";
  onRetry?: () => void;
  /** Shown instead of the table when there are no rows. */
  empty?: { title: string; body?: string; action?: ReactNode };
  sort?: SortState;
  onSort?: (key: string) => void;
  selectable?: boolean;
  selected?: ReadonlySet<string>;
  onSelectedChange?: (next: Set<string>) => void;
  bulkActions?: { label: string; onClick: (ids: string[]) => void; danger?: boolean }[];
  page?: { page: number; pages: number; total: number; from: number; to: number; onPage: (page: number) => void };
  onOpenRow?: (row: T) => void;
  rowLabel?: (row: T) => string;
};

export function DataTable<T>(p: DataTableProps<T>) {
  const u = uiCopy[p.locale];
  const state = p.state ?? "ready";
  const selected = p.selected ?? new Set<string>();
  const [active, setActive] = useState(0);
  const body = useRef<HTMLTableSectionElement>(null);
  const ids = p.rows.map(p.rowId);
  const allOn = ids.length > 0 && ids.every((id) => selected.has(id));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allOn) ids.forEach((id) => next.delete(id)); else ids.forEach((id) => next.add(id));
    p.onSelectedChange?.(next);
  };
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    p.onSelectedChange?.(next);
  };
  const onRowKey = (event: KeyboardEvent<HTMLTableRowElement>, i: number, row: T) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const n = Math.max(0, Math.min(p.rows.length - 1, i + (event.key === "ArrowDown" ? 1 : -1)));
      setActive(n);
      body.current?.querySelectorAll<HTMLElement>("tr")[n]?.focus();
    } else if (event.key === "Enter" && p.onOpenRow) {
      event.preventDefault();
      p.onOpenRow(row);
    }
  };

  if (state === "loading") {
    return (
      <div className="admin-table-state" role="status" aria-busy="true">
        <span className="sr-only">{u.loading}</span>
        <div className="admin-skeleton" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="admin-skeleton-row" />)}</div>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="admin-table-state" role="alert" data-state="error">
        <p className="admin-error">{u.failed}</p>
        {p.onRetry && <AdminButton variant="secondary" onClick={p.onRetry}>{u.retry}</AdminButton>}
      </div>
    );
  }
  if (p.rows.length === 0) return <EmptyState title={p.empty?.title ?? u.noRows} body={p.empty?.body} action={p.empty?.action} />;

  const sortFor = (key: string): "ascending" | "descending" | "none" | undefined =>
    p.sort?.key === key ? (p.sort.dir === "asc" ? "ascending" : "descending") : p.onSort ? "none" : undefined;

  return (
    <div className="admin-table-wrap">
      {p.selectable && selected.size > 0 && (
        <div className="admin-bulkbar" role="region" aria-label={u.selected(selected.size)}>
          <span role="status">{u.selected(selected.size)}</span>
          {p.bulkActions?.map((a) => <AdminButton key={a.label} variant={a.danger ? "danger" : "secondary"} onClick={() => a.onClick([...selected])}>{a.label}</AdminButton>)}
          <AdminButton variant="link" onClick={() => p.onSelectedChange?.(new Set())}>{u.clearSelection}</AdminButton>
        </div>
      )}
      <table className="admin-table admin-data-table">
        <caption>{p.caption}</caption>
        <thead>
          <tr>
            {p.selectable && (
              <th scope="col" className="admin-col-select">
                <input type="checkbox" aria-label={u.selectAll} checked={allOn} onChange={toggleAll} />
              </th>
            )}
            {p.columns.map((c) => {
              const dir = sortFor(c.key);
              return (
                <th key={c.key} scope="col" aria-sort={c.sortable ? dir : undefined} className={c.className}>
                  {c.sortable && p.onSort ? (
                    <button type="button" className="admin-sort" onClick={() => p.onSort?.(c.key)} aria-label={`${u.sortBy(c.header)}${dir === "ascending" ? `, ${u.sortedAsc}` : dir === "descending" ? `, ${u.sortedDesc}` : ""}`}>
                      <span>{c.header}</span>
                      {dir === "ascending" ? <ArrowUp size={14} aria-hidden="true" /> : dir === "descending" ? <ArrowDown size={14} aria-hidden="true" /> : <ChevronsUpDown size={14} aria-hidden="true" />}
                    </button>
                  ) : c.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={body}>
          {p.rows.map((row, i) => {
            const id = p.rowId(row);
            return (
              <tr
                key={id} tabIndex={i === active ? 0 : -1} data-row={id} aria-selected={p.selectable ? selected.has(id) : undefined}
                onFocus={(e) => { if (e.target === e.currentTarget) setActive(i); }} onKeyDown={(e) => onRowKey(e, i, row)}
                onDoubleClick={() => p.onOpenRow?.(row)}
              >
                {p.selectable && (
                  <td className="admin-col-select" data-label="">
                    <input type="checkbox" aria-label={`${u.selectRow}${p.rowLabel ? `: ${p.rowLabel(row)}` : ""}`} checked={selected.has(id)} onChange={() => toggle(id)} />
                  </td>
                )}
                {p.columns.map((c) => <td key={c.key} data-label={c.header} className={c.className}>{c.render(row)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
      {p.page && p.page.pages > 1 && (
        <nav className="admin-pager" aria-label={u.page(p.page.page, p.page.pages)}>
          <span role="status">{u.shown(p.page.from, p.page.to, p.page.total)}</span>
          <AdminButton variant="secondary" disabled={p.page.page <= 1} onClick={() => p.page?.onPage(p.page.page - 1)}>{u.previous}</AdminButton>
          <span>{u.page(p.page.page, p.page.pages)}</span>
          <AdminButton variant="secondary" disabled={p.page.page >= p.page.pages} onClick={() => p.page?.onPage(p.page.page + 1)}>{u.next}</AdminButton>
        </nav>
      )}
    </div>
  );
}

/** Sorts a copy of the rows by a value per column (numbers and text; Arabic text sorts by its own locale). */
export function sortRows<T>(rows: readonly T[], sort: SortState, value: (row: T, key: string) => string | number, locale: AdminLocale): T[] {
  if (!sort) return [...rows];
  const collator = new Intl.Collator(locale === "ar" ? "ar" : "en", { numeric: true, sensitivity: "base" });
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = value(a, sort.key);
    const y = value(b, sort.key);
    return sign * (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y)));
  });
}
