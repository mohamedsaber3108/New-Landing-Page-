// R14c: editable FAQ text (content_entries, migration 0013, key "faq").
// Text only: the questions keep the built-in number and order (lib/copy). A
// draft is saved by staff with pages:edit-draft; a Super Admin (pages:publish,
// step-up) publishes it or resets to the built-in text. Reading never fails the
// page: on any store problem the built-in text is used.
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { contentEntries } from "@/db/schema";
import type { Db } from "@/lib/api/idempotency";
import { siteCopy } from "@/lib/copy";

export const FAQ_KEY = "faq";
export type FaqLocale = "en" | "ar";
export type FaqItem = { title: string; body: string };
type State = "draft" | "published";

const line = (max: number) => z.string().trim().min(1).max(max);
export const faqItemsSchema = z.array(z.object({ title: line(200), body: line(2000) })).min(1).max(40);

/** The FAQ in lib/copy (what shows when nothing is published). */
export function builtInFaq(locale: FaqLocale): FaqItem[] {
  return siteCopy[locale].page.faq.map((f) => ({ title: f.title, body: f.body }));
}

/** The number of questions in the built-in FAQ, or in the published one (kept when the built-in list changes), or an error message. */
export function checkFaqShape(locale: FaqLocale, items: FaqItem[], publishedCount?: number): string | null {
  return items.length === builtInFaq(locale).length || items.length === publishedCount ? null : "Keep the same questions, in the same order. Only the text can change.";
}

type Failure = { ok: false; error: { code: "dependency_unavailable"; message: string } };
const UNAVAILABLE: Failure = { ok: false, error: { code: "dependency_unavailable", message: "Page text store is unavailable. Apply migration 0013." } };

export async function readFaqEntry(locale: FaqLocale, state: State): Promise<
  | { ok: true; entry: { items: FaqItem[]; updatedBy: string | null; updatedAt: string } | null }
  | Failure
> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ content: contentEntries.content, updatedBy: contentEntries.updatedBy, updatedAt: contentEntries.updatedAt })
      .from(contentEntries)
      .where(and(eq(contentEntries.key, FAQ_KEY), eq(contentEntries.locale, locale), eq(contentEntries.state, state)))
      .limit(1)) as Array<{ content: string; updatedBy: string | null; updatedAt: string }>;
    const row = rows[0];
    if (!row) return { ok: true, entry: null };
    const parsed = faqItemsSchema.safeParse(JSON.parse(row.content));
    // The owner's published text stays as it is, even when the built-in list has more questions now.
    if (!parsed.success) return { ok: true, entry: null };
    return { ok: true, entry: { items: parsed.data, updatedBy: row.updatedBy, updatedAt: row.updatedAt } };
  } catch {
    return UNAVAILABLE;
  }
}

/** What the public site shows: the published text, else the built-in one. */
export async function publicFaq(locale: FaqLocale): Promise<FaqItem[]> {
  const r = await readFaqEntry(locale, "published");
  return r.ok && r.entry ? r.entry.items : builtInFaq(locale);
}

export async function writeFaqEntry(locale: FaqLocale, state: State, items: FaqItem[], updatedBy: string | null): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const content = JSON.stringify(items);
    const now = new Date().toISOString();
    const where = and(eq(contentEntries.key, FAQ_KEY), eq(contentEntries.locale, locale), eq(contentEntries.state, state));
    const updated = (await db.update(contentEntries).set({ content, updatedBy, updatedAt: now }).where(where).returning({ id: contentEntries.id })) as Array<{ id: number }>;
    if (updated.length === 0) await db.insert(contentEntries).values({ key: FAQ_KEY, locale, state, content, updatedBy, updatedAt: now });
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

export async function deleteFaqEntry(locale: FaqLocale, state: State): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    await db.delete(contentEntries).where(and(eq(contentEntries.key, FAQ_KEY), eq(contentEntries.locale, locale), eq(contentEntries.state, state)));
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

/** Letters-only fingerprint for the audit entry (the text itself is not logged). */
export async function faqFingerprint(items: FaqItem[]): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(items)));
  const letters = "abcdefghijklmnop";
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => letters[b >> 4] + letters[b & 15]).join("");
}
