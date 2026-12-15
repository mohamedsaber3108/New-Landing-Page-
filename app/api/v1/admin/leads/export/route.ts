// GET /api/v1/admin/leads/export — CSV of the leads the current filters select (O19-L09).
//
// Permission leads:export (Super Admin and Admin), step-up (fresh MFA) for a
// session. Same filters as the list (?kind= &status=, known values only), newest
// first, at most EXPORT_MAX_ROWS rows. The fields are the list's safe fields.
// Audited: the required entry (row count and filters, never lead data) is
// written BEFORE the file leaves; no entry, no file.

import { fail, newRequestId } from "@/lib/api/envelope";
import { adminActor, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { limitKey, releaseHit } from "@/lib/api/rate-limit";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { REASON_MESSAGE, exportReason } from "@/lib/api/reason";
import { EXPORT_MAX_ROWS, listAllLeads, parseAssigneeParam } from "@/lib/api/leads";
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
  // ADM-06: the same assignee filter as the list, so the file matches the screen.
  const assignee = parseAssigneeParam(url.searchParams.get("assignee"));
  if (assignee === undefined) return fail({ code: "validation_failed", message: "assignee must be a staff id or none.", requestId });
  // LM-ADM-13: every export carries a reason (header x-export-reason, 5 to 200
  // characters). Checked before the cap slot is taken, after auth and step-up.
  const reason = exportReason(request);
  if (!reason) return fail({ code: "validation_failed", message: REASON_MESSAGE, requestId });

  // O19-L09b: 10 exports an hour per staff user (the break-glass token is its own bucket).
  // The slot is reserved here (a synchronous count, so parallel requests cannot pass the
  // cap) after the auth and filter checks, so refused and invalid tries never take one.
  // A failed read or audit gives it back, so only delivered files keep a slot.
  const actor = adminActor(request);
  const capKey = actor?.type === "staff" ? `u${actor.id}` : "break_glass";
  const limited = limitKey(request, "leadsExport", capKey, requestId);
  if (limited) return limited;

  // One extra row tells whether the cap cut the list.
  const result = await listAllLeads({ kind, status, assignee, limit: EXPORT_MAX_ROWS + 1 });
  if (!result.ok) {
    releaseHit("leadsExport", capKey);
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  const truncated = result.leads.length > EXPORT_MAX_ROWS;
  const leads = truncated ? result.leads.slice(0, EXPORT_MAX_ROWS) : result.leads;

  const auditDenied = await auditSensitive(request, requestId, {
    action: "leads:export",
    targetType: "leads",
    reason,
    after: { count: leads.length, truncated, ...(kind ? { kind } : {}), ...(status ? { status } : {}), ...(assignee !== null ? { assignee } : {}) },
  });
  if (auditDenied) {
    releaseHit("leadsExport", capKey);
    return auditDenied;
  }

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
