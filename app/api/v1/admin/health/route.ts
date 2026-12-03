// GET /api/v1/admin/health (O19-L15): read-only system health for staff.
// Permission health:view (Super Admin, Admin, and the break-glass token).
// No product links, no URLs, no secrets: see lib/api/admin-health.ts.
import { authorizeAdmin } from "@/lib/api/admin-auth";
import { readHealth } from "@/lib/api/admin-health";
import { newRequestId, ok } from "@/lib/api/envelope";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/health"]);
  if (denied) return denied;
  return ok(await readHealth(), { requestId, headers: { "Cache-Control": "no-store" } });
}
