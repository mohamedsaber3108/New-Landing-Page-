// GET /api/v1/admin/feedback (P6.5): helpful yes/no counts per page. Permission pages:view. Counts only.
import { authorizeAdmin } from "@/lib/api/admin-auth";
import { readFeedback } from "@/lib/api/admin-feedback";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/feedback"]);
  if (denied) return denied;
  try {
    return ok({ pages: await readFeedback() }, { requestId, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail({ code: "dependency_unavailable", message: "The feedback could not be read.", requestId });
  }
}
