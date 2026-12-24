// P6.5 on the shared DataTable: sorting by each column, and the screen uses DataTable and FilterBar.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sortFeedback } from "@/components/admin/admin-feedback";

const rows = [
  { contentId: "faq-2", yes: 1, no: 3 },
  { contentId: "faq-1", yes: 5, no: 0 },
  { contentId: "docs:a", yes: 0, no: 0 },
];

describe("page feedback table", () => {
  it("sorts by page, yes, no and share, both ways, without changing the input", () => {
    expect(sortFeedback(rows, { key: "page", dir: "asc" }).map((r) => r.contentId)).toEqual(["docs:a", "faq-1", "faq-2"]);
    expect(sortFeedback(rows, { key: "yes", dir: "desc" }).map((r) => r.contentId)).toEqual(["faq-1", "faq-2", "docs:a"]);
    expect(sortFeedback(rows, { key: "no", dir: "asc" }).map((r) => r.no)).toEqual([0, 0, 3]);
    expect(sortFeedback(rows, { key: "share", dir: "desc" }).map((r) => r.contentId)).toEqual(["faq-1", "faq-2", "docs:a"]);
    expect(sortFeedback(rows, null)).toBe(rows);
    expect(rows[0].contentId).toBe("faq-2");
  });
  it("uses the shared DataTable and FilterBar", () => {
    const src = readFileSync("components/admin/admin-feedback.tsx", "utf8");
    expect(src).toContain("<DataTable");
    expect(src).toContain("<FilterBar");
  });
});
