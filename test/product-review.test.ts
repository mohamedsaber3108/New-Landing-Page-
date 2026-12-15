// R14b / R20 (PR 85 low): product facts check date and the "check due" flag.
import { describe, expect, it } from "vitest";
import { REVIEW_DUE_DAYS, reviewStatus } from "@/lib/product-review";
import { products } from "@/data/products";

const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`);

describe("reviewStatus", () => {
  it("counts whole days and flags a check older than the limit", () => {
    expect(reviewStatus("2026-12-04", day("2026-12-04"))).toEqual({ ageDays: 0, due: false });
    expect(reviewStatus("2026-12-04", day("2026-12-15"))).toEqual({ ageDays: 11, due: false });
    expect(reviewStatus("2026-09-01", day("2026-11-30"))).toEqual({ ageDays: REVIEW_DUE_DAYS, due: false });
    expect(reviewStatus("2026-09-01", day("2026-12-01")).due).toBe(true);
  });

  it("an unreadable or impossible date counts as due", () => {
    for (const bad of ["2026-02-31", "soon", "2026-13-01", ""]) expect(reviewStatus(bad, day("2026-12-15")), bad).toEqual({ ageDays: null, due: true });
  });

  it("every product has a readable check date (the admin registry can show it)", () => {
    for (const p of products) expect(reviewStatus(p.reviewedAt, day("2026-12-15")).ageDays, p.id).not.toBeNull();
  });
});
