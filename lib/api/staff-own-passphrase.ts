// POST /api/v1/admin/auth/passphrase (P6.8): a signed-in staff member changes their own passphrase.
// Session only (it is your own sign-in), same-origin, rate limited. The current passphrase is required.
// Other sessions of this person end; this one stays. One audit row, never the passphrase.
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { staffSessions, staffUsers } from "@/db/schema";
import { appendAudit, staffActor } from "./audit";
import { fail, ok } from "./envelope";
import type { Db } from "./idempotency";
import { rateLimit } from "./rate-limit";
import { hashPassphrase, passphraseProblem, verifyPassphrase } from "./staff-password";
import { getSession, originAllowed } from "./staff-session";

const body = z.object({ current: z.string().min(1).max(1024), next: z.string().min(1).max(1024) }).strict();

export async function changeOwnPassphrase(request: Request, requestId: string): Promise<Response> {
  const limited = rateLimit(request, "staffSetup", requestId);
  if (limited) return limited;
  if (!originAllowed(request)) return fail({ code: "forbidden", message: "Request origin is not allowed.", requestId });
  let session;
  try {
    session = await getSession(request);
  } catch {
    return fail({ code: "dependency_unavailable", message: "Staff session store is unavailable.", requestId });
  }
  if (!session || session.stage !== "full") return fail({ code: "unauthenticated", message: "Not signed in.", requestId });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail({ code: "validation_failed", message: "Give the current and the new passphrase.", requestId });
  const problem = passphraseProblem(parsed.data.next);
  if (problem) return fail({ code: "validation_failed", message: problem, requestId });
  if (parsed.data.next === parsed.data.current) return fail({ code: "validation_failed", message: "The new passphrase must be different.", requestId });
  const actor = staffActor(session.user);
  if (!(await verifyPassphrase(parsed.data.current, session.user.passwordHash))) {
    try { await appendAudit(request, { actor, action: "auth:passphrase", result: "denied", requestId }); } catch { /* reply stays the same */ }
    return fail({ code: "validation_failed", message: "The current passphrase is not correct.", requestId });
  }
  try {
    const db = getDb() as unknown as Db;
    await appendAudit(request, { actor, action: "auth:passphrase", result: "success", requestId });
    await db.update(staffUsers).set({ passwordHash: await hashPassphrase(parsed.data.next) }).where(eq(staffUsers.id, session.user.id));
    await db.update(staffSessions).set({ expiresAt: new Date().toISOString() }).where(and(eq(staffSessions.userId, session.user.id), ne(staffSessions.id, session.sessionId)));
  } catch {
    return fail({ code: "dependency_unavailable", message: "The passphrase could not be changed.", requestId });
  }
  return ok({ changed: true }, { requestId, headers: { "Cache-Control": "no-store" } });
}
