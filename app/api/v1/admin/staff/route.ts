// GET /api/v1/admin/staff (O19-L14a) -- read-only list of staff accounts.
// Permission staff:view (Super Admin only). The read is audited by
// authorizeAdmin. No secret field is ever returned (STAFF_LIST_FIELDS).
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { z } from "zod";
import { adminActor, auditFailed, authorizeAdmin } from "@/lib/api/admin-auth";
import { scrubText } from "@/lib/api/audit";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { listStaffForAdmin, readStaffTarget, setStaffDisabled } from "@/lib/api/admin-staff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/staff"]);
  if (denied) return denied;

  const result = await listStaffForAdmin();
  if (!result.ok) return fail({ code: result.error.code, message: result.error.message, requestId });
  return ok({ count: result.staff.length, staff: result.staff }, { requestId, headers: { "Cache-Control": "no-store" } });
}

// PATCH /api/v1/admin/staff  { id, action: "disable" | "restore", reason }
// (O19-L14b, permission staff:manage: Super Admin only, MFA step-up, same-origin
// check in authorizeAdmin). Never your own account. Never the last active Super
// Admin: that guard, the change, the session end and the audit row are ONE
// db.batch in setStaffDisabled (no entry without the change, no change without
// the entry). Disabling also ends that person's open sessions; restoring also
// clears the lock.
const changeSchema = z.object({
  id: z.number().int().positive(),
  action: z.enum(["disable", "restore"]),
  reason: z.string().trim().min(1).max(500),
});

export async function PATCH(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PATCH /api/v1/admin/staff"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = changeSchema.safeParse(raw);
  const reason = parsed.success ? scrubText(parsed.data.reason).trim() : "";
  if (!parsed.success || !reason) return fail({ code: "validation_failed", message: "Invalid staff change: id, action and a reason are required.", requestId });
  const { id, action } = parsed.data;
  const disable = action === "disable";
  const headers = { "Cache-Control": "no-store" };
  const status = disable ? "disabled" : "active";

  const found = await readStaffTarget(id);
  if (!found.ok) return fail({ code: found.error.code, message: found.error.message, requestId });
  if (!found.target) return fail({ code: "not_found", message: "No staff account with that id.", requestId });
  if (found.target.disabled === disable) return ok({ id, status, changed: false }, { requestId, headers });

  if (disable) {
    const actor = adminActor(request);
    if (actor?.type === "staff" && actor.id === id) {
      return fail({ code: "conflict", message: "You cannot disable your own account.", requestId });
    }
  }

  const entry = {
    action: "staff:manage" as const,
    targetType: "staff_user",
    targetId: id,
    before: { status: disable ? "active" : "disabled" },
    after: { status },
    reason,
  };
  const result = await setStaffDisabled(request, requestId, id, disable, entry);
  if (!result.ok) {
    await auditFailed(request, requestId, entry);
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) {
    // The guarded write refused, or someone made the same change first.
    const now = await readStaffTarget(id);
    if (!now.ok) return fail({ code: now.error.code, message: now.error.message, requestId });
    if (!now.target) return fail({ code: "not_found", message: "No staff account with that id.", requestId });
    if (now.target.disabled === disable) return ok({ id, status, changed: false }, { requestId, headers });
    return fail({ code: "conflict", message: "The last active Super Admin cannot be disabled.", requestId });
  }
  return ok({ id, status, changed: true }, { requestId, headers });
}
