// R14b / R20 (PR 85 low): when the product facts in data/products.ts (account need,
// pricing page) were last checked, and whether a new check is due. Safe in client code.

/** Facts older than this many days are flagged in the admin product registry. */
export const REVIEW_DUE_DAYS = 90;

/**
 * Age of a YYYY-MM-DD check date in whole days at `nowMs`, and whether a new
 * check is due. An unreadable date counts as due (age null).
 */
export function reviewStatus(reviewedAt: string, nowMs: number = Date.now()): { ageDays: number | null; due: boolean } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(reviewedAt);
  if (!m) return { ageDays: null, due: true };
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return { ageDays: null, due: true };
  const ageDays = Math.max(0, Math.floor((nowMs - t) / 86_400_000));
  return { ageDays, due: ageDays > REVIEW_DUE_DAYS };
}
