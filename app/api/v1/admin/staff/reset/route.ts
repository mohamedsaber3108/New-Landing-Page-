// POST /api/v1/admin/staff/reset { id, mode: "mfa" | "passphrase", reason } (P6.7)
// Super Admin (staff:manage), MFA step-up, same-origin (authorizeAdmin). Never your own account
// (use My account). The reset, the end of that person's sessions and the audit row are one batch.
// mode "passphrase" returns a new one-time set-up link in THIS response only (hash stored).
import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, authorizeAdmin } from "@/lib/api/admin-auth";
import { newInviteToken, readInviteState, resetStaffAccess } from "@/lib/api/admin-staff-invite";
import { scrubText } from "@/lib/api/audit";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { sha256Hex } from "@/lib/api/staff-session";

export const dynamic = "force-dynamic";

const schema = z.object({ id: z.number().int().positive(), mode: z.enum(["mfa", "passphrase"]), reason: reasonSchema });

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/staff/reset"]);
  if (denied) return denied;
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = schema.safeParse(raw);
  const reason = parsed.success ? scrubText(parsed.data.reason).trim() : "";
  if (!parsed.success || !reason) return fail({ code: "validation_failed", message: `A staff id, a mode (mfa or passphrase) and a reason are required. ${REASON_MESSAGE}`, requestId });
  const { id, mode } = parsed.data;
  const actor = adminActor(request);
  if (actor?.type === "staff" && actor.id === id) return fail({ code: "conflict", message: "Use My account to change your own sign-in.", requestId });

  const state = await readInviteState(id);
  if (!state.ok) return fail({ code: state.error.code, message: state.error.message, requestId });
  if (state.state === "missing") return fail({ code: "not_found", message: "Staff account not found.", requestId });
  if (state.state !== "active") return fail({ code: "conflict", message: "Only an account that is set up and not disabled can be reset. A pending account gets a new set-up link instead.", requestId });

  const token = mode === "passphrase" ? newInviteToken() : null;
  const result = await resetStaffAccess(request, requestId, id, mode, token ? await sha256Hex(token) : null, reason);
  if (!result.ok) {
    await auditFailed(request, requestId, { action: "staff:manage", targetType: "staff_user", targetId: id, after: { reset: mode }, reason });
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) return fail({ code: "conflict", message: "The account changed meanwhile. Reload and try again.", requestId });
  const headers = { "Cache-Control": "no-store" };
  // Fragment, not query: the browser never sends it, so server and nginx logs never see the token.
  return ok(token ? { id, mode, expiresAt: result.expiresAt, setupPath: `/admin/setup#token=${token}` } : { id, mode }, { requestId, headers });
}
