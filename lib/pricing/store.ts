// Reads and writes the plans catalogue (migration 0017). Writes are called only after authorizeAdmin and the audit entry.
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pricingCatalogue, pricingVersions } from "@/db/schema";
import { catalogueSchema, type Catalogue } from "./schema";

export type State = "draft" | "published";
export type Stored = { content: Catalogue; revision: number; updatedBy: string | null; updatedAt: string };
export type Version = { id: number; summary: string; publishedBy: string | null; publishedAt: string };
type Failure = { ok: false };
const FAILED: Failure = { ok: false };

const parse = (text: string): Catalogue | null => {
  try { return catalogueSchema.safeParse(JSON.parse(text)).data ?? null; } catch { return null; }
};

export async function readCatalogue(state: State): Promise<{ ok: true; entry: Stored | null } | Failure> {
  try {
    const row = (await getDb().select().from(pricingCatalogue).where(eq(pricingCatalogue.state, state)).limit(1))[0];
    if (!row) return { ok: true, entry: null };
    const content = parse(row.content);
    return content ? { ok: true, entry: { content, revision: row.revision, updatedBy: row.updatedBy, updatedAt: row.updatedAt } } : FAILED;
  } catch {
    return FAILED;
  }
}

/** Saves the draft only when `revision` is still the stored one (0 = no draft yet). "stale" = somebody saved in between. */
export async function saveDraft(content: Catalogue, revision: number, by: string | null): Promise<{ ok: true; revision: number } | { ok: false; stale: boolean }> {
  const next = { content: JSON.stringify(content), revision: revision + 1, updatedBy: by, updatedAt: new Date().toISOString() };
  try {
    const rows = revision === 0
      ? await getDb().insert(pricingCatalogue).values({ state: "draft", ...next }).onConflictDoNothing().returning({ revision: pricingCatalogue.revision })
      : await getDb().update(pricingCatalogue).set(next).where(and(eq(pricingCatalogue.state, "draft"), eq(pricingCatalogue.revision, revision))).returning({ revision: pricingCatalogue.revision });
    return rows.length ? { ok: true, revision: rows[0].revision } : { ok: false, stale: true };
  } catch {
    return { ok: false, stale: false };
  }
}

export async function deleteDraft(): Promise<boolean> {
  try { await getDb().delete(pricingCatalogue).where(eq(pricingCatalogue.state, "draft")); return true; } catch { return false; }
}

/** The new published copy, its history row and (after a publish) the end of the draft: all or nothing. */
export async function publishCatalogue(content: Catalogue, summary: string, by: string | null, dropDraft: boolean): Promise<boolean> {
  const text = JSON.stringify(content);
  const at = new Date().toISOString();
  try {
    const db = getDb();
    const before = await readCatalogue("published");
    const row = { content: text, revision: (before.ok ? before.entry?.revision ?? 0 : 0) + 1, updatedBy: by, updatedAt: at };
    const live = db.insert(pricingCatalogue).values({ state: "published", ...row }).onConflictDoUpdate({ target: pricingCatalogue.state, set: row });
    const history = db.insert(pricingVersions).values({ content: text, summary, publishedBy: by, publishedAt: at });
    await db.batch(dropDraft ? [live, history, db.delete(pricingCatalogue).where(eq(pricingCatalogue.state, "draft"))] : [live, history]);
    clearPlansCache();
    return true;
  } catch {
    return false;
  }
}

export async function listVersions(limit = 20): Promise<{ ok: true; versions: Version[] } | Failure> {
  try {
    const v = pricingVersions;
    return { ok: true, versions: await getDb().select({ id: v.id, summary: v.summary, publishedBy: v.publishedBy, publishedAt: v.publishedAt }).from(v).orderBy(desc(v.id)).limit(limit) };
  } catch {
    return FAILED;
  }
}

export async function readVersion(id: number): Promise<Catalogue | null> {
  try {
    const row = (await getDb().select({ content: pricingVersions.content }).from(pricingVersions).where(eq(pricingVersions.id, id)).limit(1))[0];
    return row ? parse(row.content) : null;
  } catch {
    return null;
  }
}

const CACHE_MS = 60_000;
let cache: { at: number; value: Catalogue | null } | null = null;
export function clearPlansCache(): void { cache = null; }
/** For the public site: the published catalogue, or null when there is none or the store has a problem. Never throws. */
export async function publishedCatalogue(now = Date.now()): Promise<Catalogue | null> {
  if (cache && now - cache.at < CACHE_MS) return cache.value;
  const r = await readCatalogue("published");
  if (!r.ok) return null; // Not kept: the next visitor tries again. The page shows no price meanwhile.
  cache = { at: now, value: r.entry?.content ?? null };
  return cache.value;
}
