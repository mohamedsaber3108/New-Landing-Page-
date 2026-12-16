// Staff privacy-request queue (ref 02 §27). GET lists requests; PATCH updates a
// request's workflow (status, identity verification, assignment, note).
//
// Gated server-side by USAM_ADMIN_TOKEN via authorizeAdmin — FAILS CLOSED when
// unset (403). Identity verification is a staff action recorded here; a request
// cannot be marked fulfilled without it being set, so no data is released on an
// email address alone.

import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import {
  applyPrivacyUpdate,
  listPrivacyRequests,
  planPrivacyUpdate,
  updatePrivacyRequestSchema,
  type PrivacyWorkflow,
} from "@/lib/api/privacy-requests";
import { PRIVACY_REQUEST_STATUSES } from "@/db/schema";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/privacy-requests"]);
  if (denied) return denied;

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  // O19-L10: a filter must be a known status, so a typo never looks like an empty queue.
  if (status && !(PRIVACY_REQUEST_STATUSES as readonly string[]).includes(status)) {
    return fail({ code: "validation_failed", message: "Unknown status.", requestId });
  }
  const limitParam = url.searchParams.get("limit");
  const beforeIdParam = url.searchParams.get("beforeId");
  const limit = limitParam ? Number.parseInt(limitParam, 10) : 50;
  if (limitParam && (!Number.isFinite(limit) || limit < 1 || limit > 200)) {
    return fail({ code: "validation_failed", message: "limit must be between 1 and 200.", requestId });
  }
  // Digits only: "5abc" or "-3" must not pass as a cursor (parseInt would read 5).
  const beforeId = beforeIdParam && /^\d{1,15}$/.test(beforeIdParam) ? Number(beforeIdParam) : null;
  if (beforeIdParam && beforeId === null) {
    return fail({ code: "validation_failed", message: "beforeId must be a number.", requestId });
  }

  // One extra row tells whether an older page exists, so the last page is never empty.
  const result = await listPrivacyRequests({ status, limit: limit + 1, beforeId });
  if (!result.ok) {
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  const more = result.requests.length > limit;
  const requests = more ? result.requests.slice(0, limit) : result.requests;
  const nextCursor = more ? String(requests[requests.length - 1]?.id ?? "") : undefined;
  return ok({ count: requests.length, requests }, { requestId, nextCursor, headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PATCH /api/v1/admin/privacy-requests"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = updatePrivacyRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return fail({ code: "validation_failed", message: "Invalid update.", requestId });
  }

  const plan = await planPrivacyUpdate(parsed.data);
  if (!plan.ok) return fail({ code: plan.error.code, message: plan.error.message, requestId });
  if (!plan.found) return fail({ code: "not_found", message: "No request with that reference.", requestId });
  if (Object.keys(plan.patch).length === 0) {
    return ok({ updated: true, changed: false }, { requestId, headers: NO_STORE });
  }

  // R13a: audited write, like the lead writes. The entry (target, before, after)
  // is written FIRST: no entry, no change. The note text is personal working
  // data, so the entry records only whether it changed.
  const view = (w: PrivacyWorkflow, noteChanged: boolean) => ({
    status: w.status, identityVerified: w.identityVerified, assignedTo: w.assignedTo, ...(noteChanged ? { noteSet: w.staffNote !== null } : {}),
  });
  const noteChanged = "staffNote" in plan.patch;
  const target = {
    action: "privacy_requests:answer" as const,
    targetType: "privacy_request",
    targetId: parsed.data.reference,
    before: view(plan.before, noteChanged),
    after: view(plan.after, noteChanged),
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;

  const result = await applyPrivacyUpdate(parsed.data.reference, plan.before.status, plan.patch);
  if (!result.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) {
    await auditFailed(request, requestId, target);
    return fail({ code: "conflict", message: "The request changed meanwhile. Reload and try again.", requestId });
  }
  return ok({ updated: true, changed: true }, { requestId, headers: NO_STORE });
}
