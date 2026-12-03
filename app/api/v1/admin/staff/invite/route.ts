// POST /api/v1/admin/staff/invite { email, displayName, role, reason } (O19-L14d)
// Permission staff:manage (Super Admin, MFA step-up, same-origin: authorizeAdmin).
// Creates the account with no usable passphrase plus a one-time setup link.
// The link is in THIS response only: never stored (only its SHA-256), never
// logged, never in the audit row. User, invite and audit row are ONE db.batch.
import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, authorizeAdmin } from "@/lib/api/admin-auth";
import { emailTaken, inviteStaff, newInviteToken } from "@/lib/api/admin-staff-invite";
import { scrubText } from "@/lib/api/audit";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { sha256Hex } from "@/lib/api/staff-session";
import { STAFF_ROLES } from "@/db/schema";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  displayName: z.string().trim().min(1).max(100),
  role: z.enum(STAFF_ROLES),
  reason: z.string().trim().min(1).max(500),
});

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/staff/invite"]);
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
    return fail({ code: "validation_failed", message: "Invalid invite: a valid email, a name, a role and a reason are required.", requestId });
  }
  const { email, displayName, role } = parsed.data;
  const duplicate = () => fail({ code: "conflict", message: "A staff account with this email already exists.", requestId });

  const taken = await emailTaken(email);
  if (!taken.ok) return fail({ code: taken.error.code, message: taken.error.message, requestId });
  if (taken.taken) return duplicate();

  const token = newInviteToken();
  const result = await inviteStaff(request, requestId, { email, displayName, role, reason }, await sha256Hex(token));
  if (!result.ok) {
    const again = await emailTaken(email); // a parallel invite for the same email won
    if (again.ok && again.taken) return duplicate();
    await auditFailed(request, requestId, { action: "staff:manage", targetType: "staff_user", after: { invited: true, role }, reason });
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  // Fragment, not query: the browser never sends it, so server and nginx logs never see the token.
  return ok(
    { id: result.id, role, expiresAt: result.expiresAt, setupPath: `/admin/setup#token=${token}` },
    { requestId, headers: { "Cache-Control": "no-store" } },
  );
}
