// P6.5: "was this helpful?" answers per page, counts only (no text, no person). Newest 5000 answers.
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { content_feedback } from "@/db/schema";

export const FEEDBACK_SCAN_LIMIT = 5000;
export type FeedbackRow = { contentId: string; yes: number; no: number };

type Db = { select: () => { from: (t: unknown) => { orderBy: (o: unknown) => { limit: (n: number) => PromiseLike<unknown[]> } } } };

export async function readFeedback(): Promise<FeedbackRow[]> {
  const db = getDb() as unknown as Db;
  const rows = (await db.select().from(content_feedback).orderBy(desc(content_feedback.id)).limit(FEEDBACK_SCAN_LIMIT)) as Array<{ contentId: string; rating: number }>;
  const by = new Map<string, FeedbackRow>();
  for (const r of rows) {
    const e = by.get(r.contentId) ?? { contentId: r.contentId, yes: 0, no: 0 };
    if (r.rating === 1) e.yes++;
    else if (r.rating === -1) e.no++;
    by.set(r.contentId, e);
  }
  return [...by.values()].sort((a, b) => b.yes + b.no - (a.yes + a.no) || a.contentId.localeCompare(b.contentId));
}
