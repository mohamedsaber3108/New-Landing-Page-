// GET /api/v1/admin/leads/export — CSV of the leads the current filters select (O19-L09).
//
// Permission leads:export (Super Admin and Admin), step-up (fresh MFA) for a
// session. Same filters as the list (?kind= &status=, known values only), newest
// first, at most EXPORT_MAX_ROWS rows. The fields are the list's safe fields.
// Audited: the required entry (row count and filters, never lead data) is
// written BEFORE the file leaves; no entry, no file.

import { fail, newRequestId } from "@/lib/api/envelope";
import { adminActor, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { limitKey } from "@/lib/api/rate-limit";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { EXPORT_MAX_ROWS, listAllLeads } from "@/lib/api/leads";
import { leadsToCsv } from "@/lib/api/leads-export";
import { ENQUIRY_KINDS, LEAD_STATUSES } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();

  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/leads/export"]);
  if (denied) return denied;

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const status = url.searchParams.get("status");
  if (kind && !(ENQUIRY_KINDS as readonly string[]).includes(kind)) {
    return fail({ code: "validation_failed", message: "Unknown kind.", requestId });
  }
  if (status && !(LEAD_STATUSES as readonly string[]).includes(status)) {
    return fail({ code: "validation_failed", message: "Unknown status.", requestId });
  }

  // O19-L09b: 10 exports an hour per staff user (the break-glass token is its own bucket).
  // Counted after the auth and filter checks, so refused or invalid tries do not use it up.
  const actor = adminActor(request);
  const limited = limitKey(request, "leadsExport", actor?.type === "staff" ? `u${actor.id}` : "break_glass", requestId);
  if (limited) return limited;

  // One extra row tells whether the cap cut the list.
  const result = await listAllLeads({ kind, status, limit: EXPORT_MAX_ROWS + 1 });
  if (!result.ok) return fail({ code: result.error.code, message: result.error.message, requestId });
  const truncated = result.leads.length > EXPORT_MAX_ROWS;
  const leads = truncated ? result.leads.slice(0, EXPORT_MAX_ROWS) : result.leads;

  const auditDenied = await auditSensitive(request, requestId, {
    action: "leads:export",
    targetType: "leads",
    after: { count: leads.length, truncated, ...(kind ? { kind } : {}), ...(status ? { status } : {}) },
  });
  if (auditDenied) return auditDenied;

  const day = new Date().toISOString().slice(0, 10);
  return new Response(leadsToCsv(leads), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="usam-leads-${day}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Export-Rows": String(leads.length),
      "X-Export-Truncated": truncated ? "true" : "false",
    },
  });
}
