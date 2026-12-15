// ADM-06: lead assignment (migration 0010).
//   GET   -> active staff a lead can be assigned to: { staff: [{ id, displayName }] } (leads:view)
//   PATCH { reference, assigneeId | null } -> set or clear the assignee (leads:assign)
//
// PATCH is an audited write, like the status change: the entry with the target,
// the assignee before and after is written FIRST (no entry, no change). The
// update only applies when the assignee is still the one the entry recorded; a
// change that then fails or lost a race gets a "failed" entry. Only an active
// (not disabled) staff id is accepted.

import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { assignLeadSchema, readLeadAssignee, updateLeadAssignee } from "@/lib/api/leads";
import { listAssignableStaff, readStaffTarget } from "@/lib/api/admin-staff";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/leads/assign"]);
  if (denied) return denied;
  const result = await listAssignableStaff();
  if (!result.ok) return fail({ code: result.error.code, message: result.error.message, requestId });
  return ok({ staff: result.staff }, { requestId, headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PATCH /api/v1/admin/leads/assign"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = assignLeadSchema.safeParse(raw);
  if (!parsed.success) return fail({ code: "validation_failed", message: "Invalid assignment.", requestId });
  const { reference, assigneeId } = parsed.data;

  if (assigneeId !== null) {
    const staff = await readStaffTarget(assigneeId);
    if (!staff.ok) return fail({ code: staff.error.code, message: staff.error.message, requestId });
    if (!staff.target || staff.target.disabled) {
      return fail({ code: "validation_failed", message: "Assign to an active staff member.", requestId });
    }
  }

  const current = await readLeadAssignee(reference);
  if (!current.ok) return fail({ code: current.error.code, message: current.error.message, requestId });
  if (!current.found) return fail({ code: "not_found", message: "No lead with that reference.", requestId });
  if (current.assigneeId === assigneeId) {
    return ok({ reference, assigneeId, changed: false }, { requestId, headers: NO_STORE });
  }

  const target = {
    action: "leads:assign" as const,
    targetType: "lead",
    targetId: reference,
    before: { assigneeId: current.assigneeId },
    after: { assigneeId },
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;

  const result = await updateLeadAssignee(reference, current.assigneeId, assigneeId);
  if (!result.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) {
    await auditFailed(request, requestId, target);
    return fail({ code: "conflict", message: "The assignee changed meanwhile. Reload and try again.", requestId });
  }
  return ok({ reference, assigneeId, changed: true }, { requestId, headers: NO_STORE });
}
