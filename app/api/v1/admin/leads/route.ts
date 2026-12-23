// GET /api/v1/admin/leads — STAFF inbox for all enquiries.
//
// This closes a real gap: the owner-scoped GET /api/v1/leads only returns a
// signed-in user's OWN leads, so anonymous enterprise/government submissions
// (which have no owner) were unreachable by the team. This endpoint returns ALL
// enquiries for triage and follow-up. The list returns only the fields the
// Leads screen shows (STAFF_LIST_FIELDS in lib/api/leads.ts; judges, PR #33).
//
// Security: gated server-side by USAM_ADMIN_TOKEN via the shared authorizeAdmin
// helper. FAILS CLOSED when the token is unset (403). The token is supplied as
// an `x-admin-token` header from a trusted internal tool — never from the
// public website, a URL, or a frontend bundle.
//
// Query params: ?kind=<ENQUIRY_KINDS>  &status=<LEAD_STATUSES>  &assignee=<staff id>|none  &limit=1..200  &beforeId=<id>  &id=<lead id>
// (beforeId enables simple descending-id pagination).

import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { listAllLeads, parseAssigneeParam, readLeadStatus, updateLeadStatus, updateLeadStatusSchema } from "@/lib/api/leads";
import { ENQUIRY_KINDS, LEAD_STATUSES } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();

  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/leads"]);
  if (denied) return denied;

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const status = url.searchParams.get("status");
  // Filters must be known values (LND-ADM-03), so a typo never looks like an empty inbox.
  if (kind && !(ENQUIRY_KINDS as readonly string[]).includes(kind)) {
    return fail({ code: "validation_failed", message: "Unknown kind.", requestId });
  }
  if (status && !(LEAD_STATUSES as readonly string[]).includes(status)) {
    return fail({ code: "validation_failed", message: "Unknown status.", requestId });
  }
  // ADM-06: ?assignee=<staff id> or ?assignee=none (unassigned).
  const assignee = parseAssigneeParam(url.searchParams.get("assignee"));
  if (assignee === undefined) return fail({ code: "validation_failed", message: "assignee must be a staff id or none.", requestId });
  const limitParam = url.searchParams.get("limit");
  const beforeIdParam = url.searchParams.get("beforeId");

  const limit = limitParam ? Number.parseInt(limitParam, 10) : 50;
  if (limitParam && (!Number.isFinite(limit) || limit < 1 || limit > 200)) {
    return fail({ code: "validation_failed", message: "limit must be between 1 and 200.", requestId });
  }
  const beforeId = beforeIdParam ? Number.parseInt(beforeIdParam, 10) : null;
  if (beforeIdParam && !Number.isFinite(beforeId as number)) {
    return fail({ code: "validation_failed", message: "beforeId must be a number.", requestId });
  }

  // P1.3: ?id=<lead id> reads one lead (the detail page). Not personal: a number.
  const idParam = url.searchParams.get("id");
  const id = idParam ? Number.parseInt(idParam, 10) : null;
  if (idParam && (!Number.isInteger(id) || (id as number) < 1)) return fail({ code: "validation_failed", message: "id must be a number.", requestId });

  // One extra row tells whether an older page exists, so the last page is never empty.
  const result = await listAllLeads({ kind, status, assignee, limit: limit + 1, beforeId, id });
  if (!result.ok) {
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }

  const more = result.leads.length > limit;
  const leads = more ? result.leads.slice(0, limit) : result.leads;
  const nextCursor = more ? String(leads[leads.length - 1]?.id ?? "") : undefined;

  return ok({ count: leads.length, leads }, { requestId, nextCursor, headers: { "Cache-Control": "no-store" } });
}

// PATCH /api/v1/admin/leads  { reference, status }: change the triage status
// (permission leads:update-status). Audited write: the entry with the target,
// the status before and after is written FIRST (no entry, no change); a change
// that then fails or lost a race gets a "failed" entry. The update only applies
// when the status is still the one the entry recorded.
export async function PATCH(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PATCH /api/v1/admin/leads"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = updateLeadStatusSchema.safeParse(raw);
  if (!parsed.success) return fail({ code: "validation_failed", message: "Invalid status change.", requestId });
  const { reference, status } = parsed.data;

  const current = await readLeadStatus(reference);
  if (!current.ok) return fail({ code: current.error.code, message: current.error.message, requestId });
  if (current.status === null) return fail({ code: "not_found", message: "No lead with that reference.", requestId });
  if (current.status === status) return ok({ reference, status, changed: false }, { requestId, headers: { "Cache-Control": "no-store" } });

  const target = { action: "leads:update-status" as const, targetType: "lead", targetId: reference, before: { status: current.status }, after: { status } };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;

  const result = await updateLeadStatus(reference, current.status, status);
  if (!result.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) {
    await auditFailed(request, requestId, target);
    return fail({ code: "conflict", message: "The status changed meanwhile. Reload and try again.", requestId });
  }
  return ok({ reference, status, changed: true }, { requestId, headers: { "Cache-Control": "no-store" } });
}

