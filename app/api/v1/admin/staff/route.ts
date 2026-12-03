// GET /api/v1/admin/staff (O19-L14a) -- read-only list of staff accounts.
// Permission staff:view (Super Admin only). The read is audited by
// authorizeAdmin. No secret field is ever returned (STAFF_LIST_FIELDS).
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { listStaffForAdmin } from "@/lib/api/admin-staff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/staff"]);
  if (denied) return denied;

  const result = await listStaffForAdmin();
  if (!result.ok) return fail({ code: result.error.code, message: result.error.message, requestId });
  return ok({ count: result.staff.length, staff: result.staff }, { requestId, headers: { "Cache-Control": "no-store" } });
}
