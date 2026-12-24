"use client";

// P6.5: "was this helpful?" per page. Read only, counts only. Uses the shared DataTable (sortable columns,
// cards on a phone, the four states) and FilterBar (search kept in memory, never in the address).
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { contentCopy } from "@/lib/admin/content-copy";
import type { FeedbackRow } from "@/lib/api/admin-feedback";
import { DataTable, type Column, type SortState } from "./ui/admin-data-table";
import { FilterBar } from "./ui/admin-filter-bar";

const share = (r: FeedbackRow) => (r.yes + r.no === 0 ? -1 : r.yes / (r.yes + r.no));

/** Sort a copy of the rows by one column. Pure, so a test can check it. */
export function sortFeedback(rows: FeedbackRow[], sort: SortState): FeedbackRow[] {
  if (!sort) return rows;
  const val = (r: FeedbackRow): number | string => (sort.key === "page" ? r.contentId : sort.key === "yes" ? r.yes : sort.key === "no" ? r.no : share(r));
  const out = [...rows].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    return typeof x === "string" ? x.localeCompare(String(y)) : x - (y as number);
  });
  return sort.dir === "desc" ? out.reverse() : out;
}

export function AdminFeedback({ locale, onSessionEnd }: { locale: AdminLocale; onSessionEnd: () => void }) {
  const C = contentCopy[locale];
  const [rows, setRows] = useState<FeedbackRow[] | null | "failed">(null);
  const [sort, setSort] = useState<SortState>(null);
  const [query, setQuery] = useState("");
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);

  const load = useCallback(async (): Promise<FeedbackRow[] | "failed" | "ended"> => {
    try {
      const res = await fetch("/api/v1/admin/feedback", { credentials: "same-origin", cache: "no-store" });
      if (res.status === 401) return "ended";
      const j = (await res.json().catch(() => null)) as { data?: { pages?: FeedbackRow[] } } | null;
      return res.ok && Array.isArray(j?.data?.pages) ? j.data.pages : "failed";
    } catch {
      return "failed";
    }
  }, []);
  const take = useCallback((r: FeedbackRow[] | "failed" | "ended") => {
    if (r === "ended") { ended.current(); return; }
    setRows(r);
  }, []);
  useEffect(() => {
    let live = true;
    void load().then((r) => { if (live) take(r); });
    return () => { live = false; };
  }, [load, take]);
  const retry = () => { setRows(null); void load().then(take); };

  const columns: Column<FeedbackRow>[] = [
    { key: "page", header: C.feedbackPage, sortable: true, render: (r) => <bdi dir="ltr">{r.contentId}</bdi> },
    { key: "yes", header: C.feedbackYes, sortable: true, render: (r) => r.yes },
    { key: "no", header: C.feedbackNo, sortable: true, render: (r) => r.no },
    { key: "share", header: C.feedbackShare, sortable: true, render: (r) => (share(r) < 0 ? "-" : `${Math.round(share(r) * 100)}%`) },
  ];
  const q = query.trim().toLocaleLowerCase();
  const list = Array.isArray(rows) ? sortFeedback(q ? rows.filter((r) => r.contentId.toLocaleLowerCase().includes(q)) : rows, sort) : [];

  return (
    <section className="admin-feedback" aria-labelledby="admin-page-title">
      <p>{C.feedbackIntro}</p>
      <FilterBar id="feedback" locale={locale} search={query} onSearch={setQuery} filters={[]} values={{}} onChange={() => {}} onClear={() => setQuery("")} />
      <DataTable
        locale={locale} caption={C.feedbackCaption} columns={columns} rows={list} rowId={(r) => r.contentId}
        state={rows === null ? "loading" : rows === "failed" ? "error" : "ready"} onRetry={retry}
        empty={{ title: C.feedbackNone }}
        sort={sort}
        onSort={(key) => setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }))}
      />
    </section>
  );
}
