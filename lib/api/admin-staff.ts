// Staff list (O19-L14a), read part. Lists staff accounts for Super Admin.
// Only the fields the screen shows. Never selected: passwordHash, mfaSecretEnc,
// mfaLastStep, failedCount, session ids. lastSignInAt comes from the newest
// full session (there is no column for it).
import { and, asc, desc, eq, exists, isNull, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { adminAudit, staffInvites, staffSessions, staffUsers } from "@/db/schema";
import { adminActor } from "./admin-auth";
import { AuditUnavailable, appendAuditAtomic, type AuditEntry, type SealedAuditRow } from "./audit";
import type { ApiErrorCode } from "./envelope";
import type { Db } from "./idempotency";
import type { StaffRole } from "./staff-permissions";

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
    // Pending = invited (O19-L14d) but the set-up link was never used.
    const invites = (await db
      .select({ userId: staffInvites.userId, usedAt: staffInvites.usedAt })
      .from(staffInvites)) as Array<{ userId: number; usedAt: string | null }>;
    const invited = new Set(invites.map((i) => i.userId));
    const setUp = new Set(invites.filter((i) => i.usedAt).map((i) => i.userId));
    const now = Date.now();
    const staff = (users as Array<Record<string, unknown>>).map((u) => {
      const locked = typeof u.lockedUntil === "string" && Date.parse(u.lockedUntil) > now ? u.lockedUntil : null;
      return {
        id: u.id,
        displayName: u.displayName,
        email: u.email,
        role: u.role,
        mfaEnabled: Boolean(u.mfaEnabledAt),
        status: u.disabledAt ? "disabled" : invited.has(u.id as number) && !setUp.has(u.id as number) ? "pending" : "active",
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

// ---- ADM-06: who a lead can be assigned to -----------------------------------
/** Active (not disabled) staff, id and display name only, for the lead assignee picker. */
export async function listAssignableStaff(): Promise<
  | { ok: true; staff: Array<{ id: number; displayName: string }> }
  | { ok: false; error: { code: ApiErrorCode; message: string } }
> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(isNull(staffUsers.disabledAt))
      .orderBy(asc(staffUsers.id))
      .limit(200)) as Array<{ id: number; displayName: string }>;
    return { ok: true, staff: rows };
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

// Same column order as the admin_audit table: insert ... select needs it.
const AUDIT_COLUMNS = [
  "id", "ts", "actorType", "actorId", "role", "action", "targetType", "targetId",
  "beforeJson", "afterJson", "reason", "result", "ipHash", "requestId", "prevHash", "hash",
] as const;
export type Qb = { select(fields: unknown): { from(table: unknown): { where(cond: unknown): never } } };

export function auditSelect(row: SealedAuditRow): Record<string, unknown> {
  const v: Record<string, unknown> = { id: null, ...row }; // id null: SQLite assigns the next one
  return Object.fromEntries(AUDIT_COLUMNS.map((k) => [k, sql`${v[k]}`.as(k)]));
}

/**
 * Disable (set disabledAt, end every session of that user) or restore (clear
 * disabledAt, failedCount and lockedUntil) TOGETHER with its audit row, in one
 * db.batch (one transaction on D1):
 *   1. the user UPDATE. Disable is guarded in its own WHERE: the user is still
 *      active and is not a super_admin, or another active super_admin exists.
 *   2. (disable) the session UPDATE, only when step 1 took effect.
 *   3. the audit INSERT ... SELECT, only when step 1 took effect.
 * A refused guard changes and writes nothing. A failed audit insert rolls the
 * rest back. Resolves changed:false when the guard refused (or the user was
 * already in that state); the route then decides which.
 * shortcut: "step 1 took effect" is read back as disabled_at = <this ms>; two
 * disables of one user in the same ms could write a second audit row. Harmless.
 */
export async function setStaffDisabled(
  request: Request,
  requestId: string,
  id: number,
  disable: boolean,
  entry: Omit<AuditEntry, "actor" | "result" | "requestId">,
): Promise<{ ok: true; changed: boolean } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const now = new Date().toISOString();
    const actor = adminActor(request) ?? { type: "anonymous" as const };
    const changed = await appendAuditAtomic(request, { ...entry, actor, result: "success", requestId }, async (row) => {
      const otherActiveSuperAdmin = db
        .select({ id: staffUsers.id })
        .from(staffUsers)
        .where(and(eq(staffUsers.role, "super_admin"), isNull(staffUsers.disabledAt), ne(staffUsers.id, id)));
      const stillActive = and(eq(staffUsers.id, id), isNull(staffUsers.disabledAt));
      // Restore guard: the user is disabled right now. Restore runs the audit insert BEFORE the
      // user update, so a second restore finds nothing to restore and writes nothing.
      // ne(col, "") acts as "is not null": disabled_at holds ISO text and NULL != '' is not true.
      const disabledNow = and(eq(staffUsers.id, id), ne(staffUsers.disabledAt, ""));
      const took = disable ? and(eq(staffUsers.id, id), eq(staffUsers.disabledAt, now)) : disabledNow;
      const user = disable
        ? db
            .update(staffUsers)
            .set({ disabledAt: now })
            .where(and(stillActive, or(ne(staffUsers.role, "super_admin"), exists(otherActiveSuperAdmin))))
            .returning({ id: staffUsers.id })
        : db
            .update(staffUsers)
            .set({ disabledAt: null, failedCount: 0, lockedUntil: null })
            .where(disabledNow)
            .returning({ id: staffUsers.id });
      // Same as staff-session.ts: an expired row is not a session (getSession).
      const sessions = db
        .update(staffSessions)
        .set({ expiresAt: now })
        .where(and(eq(staffSessions.userId, id), exists(db.select({ id: staffUsers.id }).from(staffUsers).where(took))));
      const audit = db
        .insert(adminAudit)
        .select((qb) => (qb as unknown as Qb).select(auditSelect(row)).from(staffUsers).where(took));
      // Restore: audit first (its guard reads the row while it is still disabled), then the user update.
      const items: unknown[] = disable ? [user, sessions, audit] : [audit, user];
      const res = (await db.batch(items as never)) as unknown[];
      const took1 = res[disable ? 0 : 1];
      return Array.isArray(took1) && took1.length === 1;
    });
    return { ok: true, changed };
  } catch (e) {
    return e instanceof AuditUnavailable ? { ok: false, error: { code: "dependency_unavailable", message: e.message } } : UNAVAILABLE;
  }
}

// ---- O19-L14c: change a role -------------------------------------------------
/**
 * Set a staff account's role TOGETHER with its audit row and the end of that
 * user's sessions, in one db.batch (one transaction on D1). All three
 * statements use the SAME guard on the row as it is BEFORE the change, so the
 * user UPDATE runs last:
 *   guard = the user exists, the role really differs, and the user is not a
 *           super_admin, or another active super_admin exists.
 *   1. sessions UPDATE (expires now) where the guard matches.
 *   2. audit INSERT ... SELECT where the guard matches.
 *   3. user UPDATE where the guard matches (returning the id).
 * A refused guard changes and writes nothing. A failed audit insert rolls the
 * rest back. Resolves changed:false when the guard refused; the route decides why.
 * shortcut: a disabled super_admin also needs another active super_admin to be
 * demoted (stricter than needed, never unsafe). Not run on real D1.
 */
export async function setStaffRole(
  request: Request,
  requestId: string,
  id: number,
  role: StaffRole,
  entry: Omit<AuditEntry, "actor" | "result" | "requestId">,
): Promise<{ ok: true; changed: boolean } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const now = new Date().toISOString();
    const actor = adminActor(request) ?? { type: "anonymous" as const };
    const changed = await appendAuditAtomic(request, { ...entry, actor, result: "success", requestId }, async (row) => {
      const otherActiveSuperAdmin = db
        .select({ id: staffUsers.id })
        .from(staffUsers)
        .where(and(eq(staffUsers.role, "super_admin"), isNull(staffUsers.disabledAt), ne(staffUsers.id, id)));
      // Write only from the role the audit row records as "before", so a change in
      // between makes the guard refuse instead of logging a wrong before-role.
      const fromRole = (entry.before as { role?: string } | undefined)?.role;
      const parts = [eq(staffUsers.id, id), ne(staffUsers.role, role), or(ne(staffUsers.role, "super_admin"), exists(otherActiveSuperAdmin))];
      if (fromRole) parts.push(eq(staffUsers.role, fromRole as StaffRole));
      const guard = and(...parts);
      const sessions = db
        .update(staffSessions)
        .set({ expiresAt: now })
        .where(and(eq(staffSessions.userId, id), exists(db.select({ id: staffUsers.id }).from(staffUsers).where(guard))));
      const audit = db
        .insert(adminAudit)
        .select((qb) => (qb as unknown as Qb).select(auditSelect(row)).from(staffUsers).where(guard));
      const user = db.update(staffUsers).set({ role }).where(guard).returning({ id: staffUsers.id });
      const res = (await db.batch([sessions, audit, user] as never)) as unknown[];
      return Array.isArray(res[2]) && res[2].length === 1;
    });
    return { ok: true, changed };
  } catch (e) {
    return e instanceof AuditUnavailable ? { ok: false, error: { code: "dependency_unavailable", message: e.message } } : UNAVAILABLE;
  }
}
