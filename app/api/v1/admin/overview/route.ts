// GET /api/v1/admin/overview: Overview counts for the staff area (LND-ADM-07).
// Permission overview:view (every staff role, and the break-glass token).
// Each card is filtered again by its own area permission (lib/api/admin-overview.ts).
// Counts only: no names, e-mails or messages leave this route.
import { adminActor, authorizeAdmin } from "@/lib/api/admin-auth";
import { readOverview } from "@/lib/api/admin-overview";
import { newRequestId, ok } from "@/lib/api/envelope";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/overview"]);
  if (denied) return denied;
  const overview = await readOverview(adminActor(request));
  return ok(overview, { requestId, headers: { "Cache-Control": "no-store" } });
}
