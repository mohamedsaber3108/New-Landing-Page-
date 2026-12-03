// Staff list (O19-L14a), read part. Lists staff accounts for Super Admin.
// Only the fields the screen shows. Never selected: passwordHash, mfaSecretEnc,
// mfaLastStep, failedCount, session ids. lastSignInAt comes from the newest
// full session (there is no column for it).
import { asc, desc } from "drizzle-orm";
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
