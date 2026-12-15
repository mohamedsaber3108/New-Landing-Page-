// POST /api/v1/admin/outbox/retry  { id }  (R13b, permission outbox:retry)
//
// Puts ONE event that gave up (dead_letter or failed) back in the queue:
// pending, attempts 0, due now. It does not send anything itself; the next
// worker run (POST /api/v1/admin/outbox/process or a scheduled run) delivers it.
//
// Audited write: the entry (target event, status and attempts before and after)
// is written FIRST: no entry, no change. The change only applies when the
// status is still the one the entry recorded; otherwise 409 and a failed entry.

import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { RETRYABLE_OUTBOX_STATUSES, readOutboxEvent, requeueOutboxEvent } from "@/lib/api/admin-outbox";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const bodySchema = z.object({ id: z.number().int().positive() });

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/outbox/retry"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return fail({ code: "validation_failed", message: "Give the event id.", requestId });
  const { id } = parsed.data;

  const current = await readOutboxEvent(id);
  if (!current.ok) return fail({ code: current.error.code, message: current.error.message, requestId });
  if (!current.event) return fail({ code: "not_found", message: "No event with that id.", requestId });
  if (!RETRYABLE_OUTBOX_STATUSES.includes(current.event.status)) {
    return fail({ code: "conflict", message: "Only an event that gave up can be retried.", requestId });
  }

  const target = {
    action: "outbox:retry" as const,
    targetType: "outbox_event",
    targetId: String(id),
    before: { status: current.event.status, attempts: current.event.attempts },
    after: { status: "pending", attempts: 0 },
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;

  const result = await requeueOutboxEvent(id, current.event.status);
  if (!result.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: result.error.code, message: result.error.message, requestId });
  }
  if (!result.changed) {
    await auditFailed(request, requestId, target);
    return fail({ code: "conflict", message: "The event changed meanwhile. Reload and try again.", requestId });
  }
  return ok({ id, status: "pending", queued: true }, { requestId, headers: NO_STORE });
}
