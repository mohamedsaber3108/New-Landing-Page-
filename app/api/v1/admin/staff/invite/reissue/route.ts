// POST /api/v1/admin/staff/invite/reissue { id, reason } (O19-L14e)
// A new one-time set-up link for a PENDING account (invited, never set up, not
// disabled). Same gate as the invite: staff:manage, Super Admin, MFA step-up,
// same-origin. The old links end, the new one is shown in THIS response only
// (hash stored, never logged, never in the audit row). One db.batch, one audit row.
import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, authorizeAdmin } from "@/lib/api/admin-auth";
import { newInviteToken, readInviteState, reissueInvite } from "@/lib/api/admin-staff-invite";
import { scrubText } from "@/lib/api/audit";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { sha256Hex } from "@/lib/api/staff-session";

export const dynamic = "force-dynamic";

const schema = z.object({ id: z.number().int().positive(), reason: z.string().trim().min(1).max(500) });

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/staff/invite/reissue"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = schema.safeParse(raw);
  const reason = parsed.success ? scrubText(parsed.data.reason).trim() : "";
  if (!parsed.success || !reason) {
    return fail({ code: "validation_failed", message: "A staff id and a reason are required.", requestId });
  }
  const { id } = parsed.data;
  const notPending = () => fail({ code: "conflict", message: "This account is not waiting for a set-up link (already set up or disabled).", requestId });

  const state = await readInviteState(id);
  if (!state.ok) return fail({ code: state.error.code, message: state.error.message, requestId });
  if (state.state === "missing") return fail({ code: "not_found", message: "Staff account not found.", requestId });
  if (state.state !== "pending") return notPending();

  const token = newInviteToken();
  const result = await reissueInvite(request, requestId, id, await sha256Hex(token), reason);
  if (!result.ok) {
    await auditFailed(request, requestId, { action: "staff:manage", targetType: "staff_user", targetId: id, after: { reissued: true }, reason });
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) return notPending(); // the account changed between the read and the batch
  // Fragment, not query: the browser never sends it, so server and nginx logs never see the token.
  return ok(
    { id, expiresAt: result.expiresAt, setupPath: `/admin/setup#token=${token}` },
    { requestId, headers: { "Cache-Control": "no-store" } },
  );
}
