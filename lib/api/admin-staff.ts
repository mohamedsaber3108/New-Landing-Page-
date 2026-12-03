// Staff list (O19-L14a), read part. Lists staff accounts for Super Admin.
// Only the fields the screen shows. Never selected: passwordHash, mfaSecretEnc,
// mfaLastStep, failedCount, session ids. lastSignInAt comes from the newest
// full session (there is no column for it).
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { staffSessions, staffUsers } from "@/db/schema";
import type { ApiErrorCode } from "./envelope";
import type { Db } from "./idempotency";

export const STAFF_LIST_FIELDS = [
  "id", "displayName", "email", "role", "mfaEnabled", "status", "lockedUntil", "createdAt", "lastSignInAt",
] as const;

export async function listStaffForAdmin(): Promise<
  | { ok: true; staff: Array<Record<string, unknown>> }
  | { ok: false; error: { code: ApiErrorCode; message: string } }
> {
  try {
    const db = getDb() as unknown as Db;
    const users = await db
      .select({
        id: staffUsers.id,
        displayName: staffUsers.displayName,
        email: staffUsers.email,
        role: staffUsers.role,
        mfaEnabledAt: staffUsers.mfaEnabledAt,
        disabledAt: staffUsers.disabledAt,
        lockedUntil: staffUsers.lockedUntil,
        createdAt: staffUsers.createdAt,
      })
      .from(staffUsers)
      .orderBy(asc(staffUsers.id))
      .limit(200);
    // shortcut: newest 2000 sessions only; a user with none there shows no last sign-in. Upgrade with a last_login column.
    const sessions = await db
      .select({ userId: staffSessions.userId, createdAt: staffSessions.createdAt, stage: staffSessions.stage })
      .from(staffSessions)
      .orderBy(desc(staffSessions.createdAt))
      .limit(2000);
    const last = new Map<number, string>();
    for (const s of sessions as Array<{ userId: number; createdAt: string; stage: string }>) {
      if (s.stage !== "full") continue;
      const seen = last.get(s.userId);
      if (!seen || s.createdAt > seen) last.set(s.userId, s.createdAt);
    }
    const now = Date.now();
    const staff = (users as Array<Record<string, unknown>>).map((u) => {
      const locked = typeof u.lockedUntil === "string" && Date.parse(u.lockedUntil) > now ? u.lockedUntil : null;
      return {
        id: u.id,
        displayName: u.displayName,
        email: u.email,
        role: u.role,
        mfaEnabled: Boolean(u.mfaEnabledAt),
        status: u.disabledAt ? "disabled" : "active",
        lockedUntil: locked,
        createdAt: u.createdAt,
        lastSignInAt: last.get(u.id as number) ?? null,
      };
    });
    return { ok: true, staff };
  } catch {
    return { ok: false, error: { code: "dependency_unavailable", message: "Staff store is unavailable." } };
  }
}

// ---- O19-L14b: disable / restore ------------------------------------------
type Failure = { ok: false; error: { code: ApiErrorCode; message: string } };
const UNAVAILABLE: Failure = { ok: false, error: { code: "dependency_unavailable", message: "Staff store is unavailable." } };

export async function readStaffTarget(
  id: number,
): Promise<{ ok: true; target: { id: number; role: string; disabled: boolean } | null } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ id: staffUsers.id, role: staffUsers.role, disabledAt: staffUsers.disabledAt })
      .from(staffUsers)
      .where(eq(staffUsers.id, id))
      .limit(1)) as Array<{ id: number; role: string; disabledAt: string | null }>;
    const r = rows[0];
    return { ok: true, target: r ? { id: r.id, role: r.role, disabled: Boolean(r.disabledAt) } : null };
  } catch {
    return UNAVAILABLE;
  }
}

async function activeSuperAdmins(db: Db): Promise<number> {
  const rows = await db
    .select({ id: staffUsers.id })
    .from(staffUsers)
    .where(and(eq(staffUsers.role, "super_admin"), isNull(staffUsers.disabledAt)))
    .limit(2);
  return (rows as unknown[]).length;
}

export async function countActiveSuperAdmins(): Promise<{ ok: true; count: number } | Failure> {
  try {
    return { ok: true, count: await activeSuperAdmins(getDb() as unknown as Db) };
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * Disable (set disabledAt, end every session of that user) or restore (clear
 * disabledAt). shortcut: the "last active super admin" check in the route is
 * not atomic; after a disable this recounts and undoes it if none is left.
 * Upgrade with a single guarded UPDATE when the store supports it.
 */
export async function setStaffDisabled(
  id: number,
  role: string,
  disable: boolean,
): Promise<{ ok: true; changed: boolean } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const now = new Date().toISOString();
    const rows = disable
      ? await db.update(staffUsers).set({ disabledAt: now }).where(and(eq(staffUsers.id, id), isNull(staffUsers.disabledAt))).returning({ id: staffUsers.id })
      : await db.update(staffUsers).set({ disabledAt: null }).where(eq(staffUsers.id, id)).returning({ id: staffUsers.id });
    if (rows.length === 0) return { ok: true, changed: false };
    if (disable && role === "super_admin" && (await activeSuperAdmins(db)) === 0) {
      await db.update(staffUsers).set({ disabledAt: null }).where(eq(staffUsers.id, id));
      return { ok: false, error: { code: "conflict", message: "The last active Super Admin cannot be disabled." } };
    }
    // Same as staff-session.ts: an expired row is not a session (getSession).
    if (disable) await db.update(staffSessions).set({ expiresAt: now }).where(eq(staffSessions.userId, id));
    return { ok: true, changed: true };
  } catch {
    return UNAVAILABLE;
  }
}
