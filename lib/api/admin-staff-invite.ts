// Staff invite (O19-L14d). A Super Admin invites a person; there is no e-mail
// channel, so the invite is a one-time setup link shown once on screen.
//  - inviteStaff: the user row, the invite row (SHA-256 of the token only) and
//    the audit row are ONE db.batch (one transaction on D1).
//  - consumeInvite: the passphrase hash, the used_at mark and the audit row are
//    ONE db.batch, all guarded by "token unused, not expired, user not disabled".
// The token is never stored, logged or put in the audit row.
import { and, eq, exists, gte, isNull, not, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { adminAudit, staffBackupCodes, staffInvites, staffSessions, staffUsers } from "@/db/schema";
import { adminActor } from "./admin-auth";
import { auditSelect, type Qb } from "./admin-staff";
import { AuditUnavailable, appendAuditAtomic } from "./audit";
import type { ApiErrorCode } from "./envelope";
import type { Db } from "./idempotency";
import { PBKDF2_ITERATIONS } from "./staff-password";
import type { StaffRole } from "./staff-permissions";

export const INVITE_TTL_MS = 72 * 3_600_000;

type Failure = { ok: false; error: { code: ApiErrorCode; message: string } };
const UNAVAILABLE: Failure = { ok: false, error: { code: "dependency_unavailable", message: "Staff store is unavailable." } };
const fromError = (e: unknown): Failure =>
  e instanceof AuditUnavailable ? { ok: false, error: { code: "dependency_unavailable", message: e.message } } : UNAVAILABLE;

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

/** 32 random bytes, base64url (43 characters). */
export function newInviteToken(): string {
  return b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A well-formed hash nobody knows: sign-in still runs one PBKDF2 and never matches. */
function unusablePasswordHash(): string {
  const r = (n: number) => b64(crypto.getRandomValues(new Uint8Array(n)));
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${r(16)}$${r(32)}`;
}

export async function emailTaken(email: string): Promise<{ ok: true; taken: boolean } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db.select({ id: staffUsers.id }).from(staffUsers).where(eq(staffUsers.email, email)).limit(1)) as unknown[];
    return { ok: true, taken: rows.length > 0 };
  } catch {
    return UNAVAILABLE;
  }
}

export async function inviteStaff(
  request: Request,
  requestId: string,
  input: { email: string; displayName: string; role: StaffRole; reason: string },
  tokenHash: string,
): Promise<{ ok: true; id: number; expiresAt: string } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const now = new Date();
    const createdAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_MS).toISOString();
    // shortcut: next id = max(id) + 1, so the audit row can name the new user. A parallel
    // invite takes the same id, the batch fails and nothing is written (503). Retry is safe.
    const ids = (await db.select({ id: staffUsers.id }).from(staffUsers)) as Array<{ id: number }>;
    const id = Math.max(0, ...ids.map((r) => Number(r.id))) + 1;
    const actor = adminActor(request) ?? { type: "anonymous" as const };
    await appendAuditAtomic(
      request,
      { actor, action: "staff:manage", result: "success", requestId, targetType: "staff_user", targetId: id, after: { invited: true, role: input.role }, reason: input.reason },
      async (row) => {
        const user = db.insert(staffUsers).values({
          id, email: input.email, displayName: input.displayName, role: input.role,
          passwordHash: unusablePasswordHash(), createdAt, failedCount: 0, mfaLastStep: 0,
        });
        const invite = db.insert(staffInvites).values({ userId: id, tokenHash, createdAt, expiresAt });
        const audit = db.insert(adminAudit).values(row); // no conflict clause: a clash rolls the batch back
        await db.batch([user, invite, audit] as never);
        return true;
      },
    );
    return { ok: true, id, expiresAt };
  } catch (e) {
    return fromError(e);
  }
}

export type OpenInvite = { id: number; userId: number };

/** The invite for this token hash when it is unused and not expired. */
export async function findOpenInvite(tokenHash: string): Promise<{ ok: true; invite: OpenInvite | null } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ id: staffInvites.id, userId: staffInvites.userId })
      .from(staffInvites)
      .where(and(eq(staffInvites.tokenHash, tokenHash), isNull(staffInvites.usedAt), gte(staffInvites.expiresAt, new Date().toISOString())))
      .limit(1)) as OpenInvite[];
    return { ok: true, invite: rows[0] ?? null };
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * Set the passphrase hash, mark the token used and write the audit row in one
 * batch. All three share the guard "token unused, not expired, user active", and
 * the token UPDATE runs last so the other two still see it open.
 * changed:false = the guard refused (used, expired or disabled): nothing written.
 */
export async function consumeInvite(
  request: Request,
  requestId: string,
  invite: OpenInvite,
  tokenHash: string,
  passwordHash: string,
): Promise<{ ok: true; changed: boolean } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const now = new Date().toISOString();
    const changed = await appendAuditAtomic(
      request,
      {
        actor: { type: "anonymous", id: invite.userId }, action: "auth:setup", result: "success", requestId,
        targetType: "staff_user", targetId: invite.userId, after: { setup: "passphrase_set" }, reason: "invite setup",
      },
      async (row) => {
        const open = and(eq(staffInvites.tokenHash, tokenHash), isNull(staffInvites.usedAt), gte(staffInvites.expiresAt, now));
        const active = and(eq(staffUsers.id, invite.userId), isNull(staffUsers.disabledAt));
        const guard = and(open, exists(db.select({ id: staffUsers.id }).from(staffUsers).where(active)));
        const audit = db.insert(adminAudit).select((qb) => (qb as unknown as Qb).select(auditSelect(row)).from(staffInvites).where(guard));
        const user = db
          .update(staffUsers)
          .set({ passwordHash })
          .where(and(active, exists(db.select({ id: staffInvites.id }).from(staffInvites).where(open))));
        const used = db.update(staffInvites).set({ usedAt: now }).where(guard).returning({ id: staffInvites.id });
        const res = (await db.batch([audit, user, used] as never)) as unknown[];
        return Array.isArray(res[2]) && res[2].length === 1;
      },
    );
    return { ok: true, changed };
  } catch (e) {
    return fromError(e);
  }
}

// ---- O19-L14e: re-issue a set-up link ----------------------------------------
export type InviteState = "missing" | "disabled" | "pending" | "active";

/**
 * pending = not disabled, has invite rows, none used (same rule as the staff list).
 * "active" covers set-up accounts and accounts made without an invite (CLI).
 */
export async function readInviteState(userId: number): Promise<{ ok: true; state: InviteState } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const users = (await db
      .select({ id: staffUsers.id, disabledAt: staffUsers.disabledAt })
      .from(staffUsers)
      .where(eq(staffUsers.id, userId))
      .limit(1)) as Array<{ id: number; disabledAt: string | null }>;
    if (!users[0]) return { ok: true, state: "missing" };
    if (users[0].disabledAt) return { ok: true, state: "disabled" };
    const invites = (await db
      .select({ usedAt: staffInvites.usedAt })
      .from(staffInvites)
      .where(eq(staffInvites.userId, userId))) as Array<{ usedAt: string | null }>;
    return { ok: true, state: invites.length > 0 && invites.every((i) => !i.usedAt) ? "pending" : "active" };
  } catch {
    return UNAVAILABLE;
  }
}

// Same column order as staff_invites: insert ... select is positional.
function inviteSelect(userId: number, tokenHash: string, createdAt: string, expiresAt: string): Record<string, unknown> {
  const v: Record<string, unknown> = { id: null, userId, tokenHash, createdAt, expiresAt, usedAt: null };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sql`${x}`.as(k)]));
}

/**
 * New set-up link for a PENDING account, in ONE db.batch (one transaction on D1):
 *   1. audit INSERT ... SELECT (staff:manage, after { reissued: true })
 *   2. UPDATE: every open invite of the user ends now (expires_at in the past).
 *      They are NOT marked used: a used invite would make the list show "active".
 *   3. INSERT ... SELECT: the new invite (hash only, 72 h)
 * All three share the guard "user exists, not disabled, has invites, none used".
 * None of them changes what the guard reads, so their order is safe.
 * changed:false = the guard refused: nothing written. A failed audit insert rolls all back.
 * shortcut: success is read back by the new token hash after the batch (the fake store has
 * no returning on insert-select). A throw in that read would re-run the batch and fail on
 * the unique hash, so nothing doubles. Not run on real D1.
 */
export async function reissueInvite(
  request: Request,
  requestId: string,
  userId: number,
  tokenHash: string,
  reason: string,
): Promise<{ ok: true; changed: boolean; expiresAt: string } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const ended = new Date(nowMs - 1000).toISOString();
    const expiresAt = new Date(nowMs + INVITE_TTL_MS).toISOString();
    const actor = adminActor(request) ?? { type: "anonymous" as const };
    const changed = await appendAuditAtomic(
      request,
      { actor, action: "staff:manage", result: "success", requestId, targetType: "staff_user", targetId: userId, after: { reissued: true }, reason },
      async (row) => {
        const ofUser = eq(staffInvites.userId, userId);
        const guard = and(
          eq(staffUsers.id, userId),
          isNull(staffUsers.disabledAt),
          exists(db.select({ id: staffInvites.id }).from(staffInvites).where(ofUser)),
          not(exists(db.select({ id: staffInvites.id }).from(staffInvites).where(and(ofUser, not(isNull(staffInvites.usedAt)))))),
        );
        const audit = db.insert(adminAudit).select((qb) => (qb as unknown as Qb).select(auditSelect(row)).from(staffUsers).where(guard));
        const ending = db
          .update(staffInvites)
          .set({ expiresAt: ended })
          .where(and(ofUser, isNull(staffInvites.usedAt), gte(staffInvites.expiresAt, now), exists(db.select({ id: staffUsers.id }).from(staffUsers).where(guard))));
        const fresh = db
          .insert(staffInvites)
          .select((qb) => (qb as unknown as Qb).select(inviteSelect(userId, tokenHash, now, expiresAt)).from(staffUsers).where(guard));
        await db.batch([audit, ending, fresh] as never);
        const made = (await db.select({ id: staffInvites.id }).from(staffInvites).where(eq(staffInvites.tokenHash, tokenHash)).limit(1)) as unknown[];
        return made.length === 1;
      },
    );
    return { ok: true, changed, expiresAt };
  } catch (e) {
    return fromError(e);
  }
}

// ---- P6.7: reset the MFA or the passphrase of a set-up account ---------------
export type ResetMode = "mfa" | "passphrase";

/**
 * ONE db.batch, all guarded by "user exists and is not disabled":
 *   1. audit INSERT ... SELECT (staff:manage, after { reset: mode })
 *   mfa:        2. clear the TOTP secret and MFA date, 3. retire unused backup codes
 *   passphrase: 2. an unusable passphrase hash and no lock, 3. end open links, 4. a new set-up link (72 h)
 *   last:       end every open session of that user.
 * The next sign-in asks to set up MFA again (roles that need it), or the person sets a new
 * passphrase with the link. No data is deleted: codes are marked used, not removed.
 */
export async function resetStaffAccess(
  request: Request,
  requestId: string,
  userId: number,
  mode: ResetMode,
  tokenHash: string | null,
  reason: string,
): Promise<{ ok: true; changed: boolean; expiresAt: string | null } | Failure> {
  try {
    const db = getDb() as unknown as Db;
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const ended = new Date(nowMs - 1000).toISOString();
    const expiresAt = mode === "passphrase" ? new Date(nowMs + INVITE_TTL_MS).toISOString() : null;
    const actor = adminActor(request) ?? { type: "anonymous" as const };
    const changed = await appendAuditAtomic(
      request,
      { actor, action: "staff:manage", result: "success", requestId, targetType: "staff_user", targetId: userId, after: { reset: mode }, reason },
      async (row) => {
        const guard = and(eq(staffUsers.id, userId), isNull(staffUsers.disabledAt));
        const userOk = exists(db.select({ id: staffUsers.id }).from(staffUsers).where(guard));
        const audit = db.insert(adminAudit).select((qb) => (qb as unknown as Qb).select(auditSelect(row)).from(staffUsers).where(guard));
        const sessions = db.update(staffSessions).set({ expiresAt: now }).where(and(eq(staffSessions.userId, userId), userOk));
        if (mode === "mfa") {
          const user = db.update(staffUsers).set({ mfaSecretEnc: null, mfaEnabledAt: null, mfaLastStep: 0 }).where(guard).returning({ id: staffUsers.id });
          const codes = db.update(staffBackupCodes).set({ usedAt: now }).where(and(eq(staffBackupCodes.userId, userId), isNull(staffBackupCodes.usedAt), userOk));
          const res = (await db.batch([audit, user, codes, sessions] as never)) as unknown[];
          return Array.isArray(res[1]) && res[1].length === 1;
        }
        const ofUser = eq(staffInvites.userId, userId);
        const user = db.update(staffUsers).set({ passwordHash: unusablePasswordHash(), failedCount: 0, lockedUntil: null }).where(guard).returning({ id: staffUsers.id });
        const ending = db.update(staffInvites).set({ expiresAt: ended }).where(and(ofUser, isNull(staffInvites.usedAt), gte(staffInvites.expiresAt, now), userOk));
        const fresh = db.insert(staffInvites).select((qb) => (qb as unknown as Qb).select(inviteSelect(userId, tokenHash ?? "", now, expiresAt ?? now)).from(staffUsers).where(guard));
        const res = (await db.batch([audit, user, ending, fresh, sessions] as never)) as unknown[];
        return Array.isArray(res[1]) && res[1].length === 1;
      },
    );
    return { ok: true, changed, expiresAt };
  } catch (e) {
    return fromError(e);
  }
}
