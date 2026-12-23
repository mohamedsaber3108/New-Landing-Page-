// PATCH /api/v1/admin/auth/language: saves the admin language of the signed-in staff member (P2.1),
// so it follows them to every device. Session only (no extra permission: it is your own setting).
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { staffUsers } from "@/db/schema";
import { appendAudit, staffActor } from "./audit";
import { fail, ok } from "./envelope";
import type { Db } from "./idempotency";
import { getSession, originAllowed } from "./staff-session";

const body = z.object({ language: z.enum(["ar", "en"]) }).strict();

export async function setLanguage(request: Request, requestId: string): Promise<Response> {
  if (!originAllowed(request)) return fail({ code: "forbidden", message: "Request origin is not allowed.", requestId });
  let session;
  try {
    session = await getSession(request);
  } catch {
    return fail({ code: "dependency_unavailable", message: "Staff session store is unavailable.", requestId });
  }
  if (!session || session.stage === "mfa_pending") return fail({ code: "unauthenticated", message: "Not signed in.", requestId });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail({ code: "validation_failed", message: "language must be ar or en.", requestId });
  try {
    await (getDb() as unknown as Db).update(staffUsers).set({ language: parsed.data.language }).where(eq(staffUsers.id, session.user.id));
    await appendAudit(request, { actor: staffActor(session.user), action: "auth:language", result: "success", requestId });
  } catch {
    return fail({ code: "internal_error", message: "The language could not be saved.", requestId });
  }
  return ok({ language: parsed.data.language }, { requestId, headers: { "Cache-Control": "no-store" } });
}
