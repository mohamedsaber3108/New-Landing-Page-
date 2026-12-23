"use client";

// P6.5: "was this helpful?" per page. Read only, counts only.
import { useEffect, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { contentCopy } from "@/lib/admin/content-copy";
import type { FeedbackRow } from "@/lib/api/admin-feedback";

export function AdminFeedback({ locale, onSessionEnd }: { locale: AdminLocale; onSessionEnd: () => void }) {
  const C = contentCopy[locale];
  const [rows, setRows] = useState<FeedbackRow[] | null | "failed">(null);
  const ended = useRef(onSessionEnd);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const res = await fetch("/api/v1/admin/feedback", { credentials: "same-origin", cache: "no-store" });
        if (res.status === 401) { ended.current(); return; }
        const j = (await res.json().catch(() => null)) as { data?: { pages?: FeedbackRow[] } } | null;
        if (live) setRows(res.ok && Array.isArray(j?.data?.pages) ? j.data.pages : "failed");
      } catch {
        if (live) setRows("failed");
      }
    })();
    return () => { live = false; };
  }, []);
  return (
    <section className="admin-feedback" aria-labelledby="admin-page-title">
      <p>{C.feedbackIntro}</p>
      {rows === null ? <p role="status">{C.loading}</p>
        : rows === "failed" ? <p role="alert">{C.feedbackFailed}</p>
        : rows.length === 0 ? <p>{C.feedbackNone}</p>
        : (
          <div className="admin-table-scroll" role="region" aria-label={C.feedbackIntro} tabIndex={0}>
          <table className="admin-table">
            <caption className="sr-only">{C.feedbackIntro}</caption>
            <thead><tr><th scope="col">{C.feedbackPage}</th><th scope="col">{C.feedbackYes}</th><th scope="col">{C.feedbackNo}</th><th scope="col">{C.feedbackShare}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.contentId}>
                  <th scope="row"><bdi dir="ltr">{r.contentId}</bdi></th>
                  <td>{r.yes}</td><td>{r.no}</td>
                  <td>{r.yes + r.no === 0 ? "-" : `${Math.round((r.yes / (r.yes + r.no)) * 100)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
    </section>
  );
}
