// R13c: policy text editing. One working draft per policy and language
// (policy_drafts, migration 0011). Staff with policies:edit-draft save it; only
// a Super Admin publishes it (policies:publish, step-up), after counsel. The
// draft is never shown to the public. Drafts edit TEXT only: the sections must
// stay the built-in ones, in the same order, so structure and section ids
// (anchors, the "pending" marks) cannot drift.
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { policyDrafts } from "@/db/schema";
import type { Db } from "@/lib/api/idempotency";
import { getPolicy, localizedPolicy, type Locale, type PolicyType } from "./policies";
import { resolvePolicy } from "./store";

const line = (max: number) => z.string().trim().min(1).max(max);

/** The editable text of one policy in one language. */
export const policyTextSchema = z.object({
  title: line(200),
  scope: line(2000),
  appliesTo: line(2000),
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        heading: line(200),
        body: z.array(line(4000)).min(1).max(40),
      }),
    )
    .min(1)
    .max(60),
});
export type PolicyText = z.infer<typeof policyTextSchema>;

/** The text fields of a localized policy (what an editor starts from). */
function textOf(p: { title: string; scope: string; appliesTo: string; sections: Array<{ id: string; heading: string; body: string[] }> }): PolicyText {
  return { title: p.title, scope: p.scope, appliesTo: p.appliesTo, sections: p.sections.map((s) => ({ id: s.id, heading: s.heading, body: [...s.body] })) };
}

/**
 * Check a draft against the built-in policy: same section ids in the same order.
 * Returns an error message, or null when the draft fits.
 */
export function checkDraftStructure(type: PolicyType, text: PolicyText): string | null {
  const base = getPolicy(type);
  if (!base) return `Unknown policy type "${type}".`;
  const want = base.sections.map((s) => s.id);
  const got = text.sections.map((s) => s.id);
  if (want.length !== got.length || want.some((id, i) => id !== got[i])) {
    return "The draft must keep the built-in sections, in the same order. Only the text can change.";
  }
  return null;
}

type Failure = { ok: false; error: { code: "dependency_unavailable"; message: string } };
const UNAVAILABLE: Failure = { ok: false, error: { code: "dependency_unavailable", message: "Policy draft store is unavailable. Apply migration 0011." } };

/** The saved draft, or null. */
export async function readDraft(type: PolicyType, locale: Locale): Promise<
  | { ok: true; draft: { text: PolicyText; updatedBy: string | null; updatedAt: string } | null }
  | Failure
> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ content: policyDrafts.content, updatedBy: policyDrafts.updatedBy, updatedAt: policyDrafts.updatedAt })
      .from(policyDrafts)
      .where(and(eq(policyDrafts.policyType, type), eq(policyDrafts.locale, locale)))
      .limit(1)) as Array<{ content: string; updatedBy: string | null; updatedAt: string }>;
    const row = rows[0];
    if (!row) return { ok: true, draft: null };
    const parsed = policyTextSchema.safeParse(JSON.parse(row.content));
    if (!parsed.success) return { ok: true, draft: null };
    return { ok: true, draft: { text: parsed.data, updatedBy: row.updatedBy, updatedAt: row.updatedAt } };
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * What the editor shows: the saved draft if there is one, else the text in force
 * now (the published version, or the built-in baseline).
 */
export async function editableText(type: PolicyType, locale: Locale): Promise<
  | { ok: true; source: "draft" | "current"; text: PolicyText; updatedBy: string | null; updatedAt: string | null }
  | Failure
> {
  const saved = await readDraft(type, locale);
  if (!saved.ok) return saved;
  if (saved.draft) return { ok: true, source: "draft", text: saved.draft.text, updatedBy: saved.draft.updatedBy, updatedAt: saved.draft.updatedAt };
  const current = (await resolvePolicy(type, locale, { preview: true })) ?? localizedPolicy(getPolicy(type)!, locale);
  return { ok: true, source: "current", text: textOf(current), updatedBy: null, updatedAt: null };
}

/** Save (insert or replace) the draft. Call only after authorizeAdmin and the audit entry. */
export async function saveDraft(type: PolicyType, locale: Locale, text: PolicyText, updatedBy: string | null): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const content = JSON.stringify(text);
    const now = new Date().toISOString();
    const updated = (await db
      .update(policyDrafts)
      .set({ content, updatedBy, updatedAt: now })
      .where(and(eq(policyDrafts.policyType, type), eq(policyDrafts.locale, locale)))
      .returning({ id: policyDrafts.id })) as Array<{ id: number }>;
    if (updated.length === 0) {
      await db.insert(policyDrafts).values({ policyType: type, locale, content, updatedBy, updatedAt: now });
    }
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

/** Remove the draft (after it was published, or when staff discard it). */
export async function deleteDraft(type: PolicyType, locale: Locale): Promise<{ ok: true } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    await db.delete(policyDrafts).where(and(eq(policyDrafts.policyType, type), eq(policyDrafts.locale, locale)));
    return { ok: true };
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * The published content for a draft: the draft's text on the built-in sections,
 * which keep their id and "pending" mark. Call after checkDraftStructure.
 */
export function draftToContent(type: PolicyType, locale: Locale, text: PolicyText): Record<string, unknown> {
  const base = localizedPolicy(getPolicy(type)!, locale);
  return {
    title: text.title,
    scope: text.scope,
    appliesTo: text.appliesTo,
    sections: base.sections.map((s, i) => ({ ...s, heading: text.sections[i].heading, body: text.sections[i].body })),
  };
}

/**
 * A short, stable fingerprint of a text (for the audit entry; the text itself is
 * not logged): the first 8 bytes of SHA-256, one letter a-p per 4 bits. Letters
 * only, because the audit scrubber replaces long digit runs as phone numbers.
 */
export async function textFingerprint(text: PolicyText): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(text)));
  const letters = "abcdefghijklmnop";
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => letters[b >> 4] + letters[b & 15]).join("");
}
