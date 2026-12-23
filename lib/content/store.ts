// P6: read and write editable page text (content_entries) and its history (content_versions, migration 0015).
// Reading never fails a public page: on any store problem the built-in text is used.
// Writes are called only after authorizeAdmin and the audit entry.
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { contentEntries, contentVersions } from "@/db/schema";
import type { Db } from "@/lib/api/idempotency";
import { CONTENT_KEYS, LANGS, cleanValues, contentKeyDef, type ContentKeyDef, type Lang, type Values } from "./registry";

export type State = "draft" | "published";
export const entryKey = (key: string) => `site:${key}`;

export type Entry = { values: Values; updatedBy: string | null; updatedAt: string };
export type Failure = { ok: false; error: { code: "dependency_unavailable"; message: string } };
const UNAVAILABLE: Failure = { ok: false, error: { code: "dependency_unavailable", message: "Page text store is unavailable. Apply migration 0015." } };

function parse(def: ContentKeyDef, text: string): Values | null {
  try {
    const raw = JSON.parse(text) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    return cleanValues(def, raw as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function readEntry(def: ContentKeyDef, locale: Lang, state: State): Promise<{ ok: true; entry: Entry | null } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ content: contentEntries.content, updatedBy: contentEntries.updatedBy, updatedAt: contentEntries.updatedAt })
      .from(contentEntries)
      .where(and(eq(contentEntries.key, entryKey(def.key)), eq(contentEntries.locale, locale), eq(contentEntries.state, state)))
      .limit(1)) as Array<{ content: string; updatedBy: string | null; updatedAt: string }>;
    const row = rows[0];
    if (!row) return { ok: true, entry: null };
    const values = parse(def, row.content);
    return { ok: true, entry: values ? { values, updatedBy: row.updatedBy, updatedAt: row.updatedAt } : null };
  } catch {
    return UNAVAILABLE;
  }
}

export async function writeEntry(def: ContentKeyDef, locale: Lang, state: State, values: Values, updatedBy: string | null): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const content = JSON.stringify(cleanValues(def, values));
    const now = new Date().toISOString();
    const where = and(eq(contentEntries.key, entryKey(def.key)), eq(contentEntries.locale, locale), eq(contentEntries.state, state));
    const updated = (await db.update(contentEntries).set({ content, updatedBy, updatedAt: now }).where(where).returning({ id: contentEntries.id })) as Array<{ id: number }>;
    if (updated.length === 0) await db.insert(contentEntries).values({ key: entryKey(def.key), locale, state, content, updatedBy, updatedAt: now });
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

export async function deleteEntry(def: ContentKeyDef, locale: Lang, state: State): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    await db.delete(contentEntries).where(and(eq(contentEntries.key, entryKey(def.key)), eq(contentEntries.locale, locale), eq(contentEntries.state, state)));
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

export type Version = { id: number; locale: Lang; values: Values; publishedBy: string | null; publishedAt: string };

export async function addVersion(def: ContentKeyDef, locale: Lang, values: Values, publishedBy: string | null, at: string = new Date().toISOString()): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    await db.insert(contentVersions).values({ key: entryKey(def.key), locale, content: JSON.stringify(cleanValues(def, values)), publishedBy, publishedAt: at });
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

/** Newest first. */
export async function listVersions(def: ContentKeyDef, limit = 10): Promise<{ ok: true; versions: Version[] } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ id: contentVersions.id, locale: contentVersions.locale, content: contentVersions.content, publishedBy: contentVersions.publishedBy, publishedAt: contentVersions.publishedAt })
      .from(contentVersions)
      .where(eq(contentVersions.key, entryKey(def.key)))
      .orderBy(desc(contentVersions.id))
      .limit(limit * 2)) as Array<{ id: number; locale: string; content: string; publishedBy: string | null; publishedAt: string }>;
    const versions: Version[] = [];
    for (const r of rows) {
      const values = parse(def, r.content);
      if (values && (r.locale === "en" || r.locale === "ar")) versions.push({ id: r.id, locale: r.locale, values, publishedBy: r.publishedBy, publishedAt: r.publishedAt });
    }
    return { ok: true, versions };
  } catch {
    return UNAVAILABLE;
  }
}

/** What each language shows: the published text, else the built-in text. */
export async function effectiveValues(def: ContentKeyDef, state: State): Promise<{ ok: true; byLocale: Record<Lang, Values> } | Failure> {
  const byLocale = {} as Record<Lang, Values>;
  for (const l of LANGS) {
    const r = await readEntry(def, l, state);
    if (!r.ok) return r;
    byLocale[l] = { ...def.builtIn(l), ...(r.entry?.values ?? {}) };
  }
  return { ok: true, byLocale };
}

/** For the public site: published text per key and language. A key with nothing published is left out. */
export async function readPublishedOverrides(): Promise<Record<string, Partial<Record<Lang, Values>>>> {
  const out: Record<string, Partial<Record<Lang, Values>>> = {};
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ key: contentEntries.key, locale: contentEntries.locale, content: contentEntries.content })
      .from(contentEntries)
      .where(eq(contentEntries.state, "published"))) as Array<{ key: string; locale: string; content: string }>;
    for (const r of rows) {
      if (!r.key.startsWith("site:") || (r.locale !== "en" && r.locale !== "ar")) continue;
      const def = contentKeyDef(r.key.slice(5));
      if (!def) continue;
      const values = parse(def, r.content);
      if (!values) continue;
      (out[def.key] ??= {})[r.locale] = { ...def.builtIn(r.locale), ...Object.fromEntries(Object.entries(values).filter(([, v]) => v !== "")) };
    }
  } catch {
    return {};
  }
  return out;
}

export { CONTENT_KEYS };
