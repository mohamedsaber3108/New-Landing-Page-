// P6.6: internal notes on a lead (lead_notes, migration 0016). Staff only. @Name mentions are matched
// to ACTIVE staff display names and stored as ids. Plain text only.
import { desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { enquiries, leadNotes, staffUsers } from "@/db/schema";
import type { ApiErrorCode } from "./envelope";
import type { Db } from "./idempotency";

export const NOTE_MAX = 2000;
export const noteSchema = z.object({ leadId: z.number().int().positive(), body: z.string().trim().min(1).max(NOTE_MAX) }).strict();

type Failure = { ok: false; error: { code: ApiErrorCode; message: string } };
const UNAVAILABLE: Failure = { ok: false, error: { code: "dependency_unavailable", message: "Lead notes store is unavailable. Apply migration 0016." } };

export type Note = { id: number; leadId: number; staffId: number | null; author: string | null; body: string; mentions: { id: number; name: string }[]; createdAt: string };
type Staff = { id: number; displayName: string };

/** Staff named with @ in the text. Longest names first, so "@Amal Ali" wins over "@Amal". Case-insensitive. */
export function findMentions(text: string, staff: Staff[]): number[] {
  let lower = text.toLocaleLowerCase();
  const found = new Set<number>();
  for (const s of [...staff].sort((a, b) => b.displayName.length - a.displayName.length)) {
    const name = s.displayName.trim().toLocaleLowerCase();
    if (!name) continue;
    let at = lower.indexOf("@" + name);
    while (at !== -1) {
      const end = at + 1 + name.length;
      const after = lower[end];
      if (after === undefined || !/[\p{L}\p{N}]/u.test(after)) {
        found.add(s.id);
        // A matched mention is used up, so "@Amal Ali" is not also "@Amal".
        lower = lower.slice(0, at) + " ".repeat(end - at) + lower.slice(end);
        at = lower.indexOf("@" + name);
        continue;
      }
      at = lower.indexOf("@" + name, at + 1);
    }
  }
  return [...found].sort((a, b) => a - b);
}

async function activeStaff(db: Db): Promise<Staff[]> {
  return (await db.select({ id: staffUsers.id, displayName: staffUsers.displayName }).from(staffUsers).where(isNull(staffUsers.disabledAt))) as Staff[];
}

export async function leadExists(leadId: number): Promise<{ ok: true; exists: boolean; reference: string | null } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db.select({ id: enquiries.id, reference: enquiries.reference }).from(enquiries).where(eq(enquiries.id, leadId)).limit(1)) as Array<{ id: number; reference: string }>;
    return { ok: true, exists: rows.length === 1, reference: rows[0]?.reference ?? null };
  } catch {
    return UNAVAILABLE;
  }
}

export async function listNotes(leadId: number): Promise<{ ok: true; notes: Note[] } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db.select().from(leadNotes).where(eq(leadNotes.leadId, leadId)).orderBy(desc(leadNotes.id)).limit(200)) as Array<{ id: number; leadId: number; staffId: number | null; body: string; mentions: string; createdAt: string }>;
    const staff = (await db.select({ id: staffUsers.id, displayName: staffUsers.displayName }).from(staffUsers)) as Staff[];
    const name = (id: number | null) => (id === null ? null : staff.find((s) => s.id === id)?.displayName ?? null);
    return {
      ok: true,
      notes: rows.map((r) => {
        let ids: number[] = [];
        try { const v = JSON.parse(r.mentions) as unknown; if (Array.isArray(v)) ids = v.filter((x): x is number => Number.isInteger(x)); } catch { ids = []; }
        return { id: r.id, leadId: r.leadId, staffId: r.staffId, author: name(r.staffId), body: r.body, createdAt: r.createdAt, mentions: ids.map((id) => ({ id, name: name(id) ?? "" })).filter((m) => m.name) };
      }),
    };
  } catch {
    return UNAVAILABLE;
  }
}

export async function addNote(leadId: number, staffId: number | null, body: string): Promise<{ ok: true; mentions: number[] } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const mentions = findMentions(body, await activeStaff(db));
    await db.insert(leadNotes).values({ leadId, staffId, body, mentions: JSON.stringify(mentions), createdAt: new Date().toISOString() });
    return { ok: true, mentions };
  } catch {
    return UNAVAILABLE;
  }
}

/** Notes that name this staff member, newest first (for "mentioned me"). */
export async function mentionsOf(staffId: number, limit = 20): Promise<{ ok: true; leadIds: number[] } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db.select({ leadId: leadNotes.leadId, mentions: leadNotes.mentions }).from(leadNotes).orderBy(desc(leadNotes.id)).limit(500)) as Array<{ leadId: number; mentions: string }>;
    const ids: number[] = [];
    for (const r of rows) {
      try { const v = JSON.parse(r.mentions) as unknown; if (Array.isArray(v) && v.includes(staffId) && !ids.includes(r.leadId)) ids.push(r.leadId); } catch { /* skip */ }
      if (ids.length >= limit) break;
    }
    return { ok: true, leadIds: ids };
  } catch {
    return UNAVAILABLE;
  }
}
