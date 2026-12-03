// GET /api/v1/admin/outbox (O19-L12) -- STAFF view of notification events,
// newest first. Permission outbox:view (Super Admin, Admin). Every read is
// audited by authorizeAdmin. Only the shown fields (STAFF_OUTBOX_LIST_FIELDS).
// Query: ?status=<OUTBOX_STATUSES> &limit=1..200 &beforeId=<digits>
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { isOutboxStatus, listOutboxForStaff, notifyChannelConfigured, notifyChannelState } from "@/lib/api/admin-outbox";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/outbox"]);
  if (denied) return denied;

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  if (status && !isOutboxStatus(status)) {
    return fail({ code: "validation_failed", message: "Unknown status.", requestId });
  }
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam ? Number.parseInt(limitParam, 10) : 50;
  if (limitParam && (!/^\d{1,3}$/.test(limitParam) || limit < 1 || limit > 200)) {
    return fail({ code: "validation_failed", message: "limit must be between 1 and 200.", requestId });
  }
  const beforeParam = url.searchParams.get("beforeId");
  const beforeId = beforeParam && /^\d{1,15}$/.test(beforeParam) ? Number(beforeParam) : null;
  if (beforeParam && beforeId === null) {
    return fail({ code: "validation_failed", message: "beforeId must be a number.", requestId });
  }

  // One extra row tells whether an older page exists, so the last page is never empty.
  const result = await listOutboxForStaff({ status, limit: limit + 1, beforeId });
  if (!result.ok) return fail({ code: result.error.code, message: result.error.message, requestId });
  const more = result.events.length > limit;
  const events = more ? result.events.slice(0, limit) : result.events;
  const nextCursor = more ? String(events[events.length - 1]?.id ?? "") : undefined;
  // channelConfigured: a yes/no only, never the channel itself (the webhook URL is a secret).
  // channelState: webhook, invalid_webhook or none. A fixed word only, never the URL.
  return ok({ count: events.length, events, channelConfigured: notifyChannelConfigured(), channelState: notifyChannelState() }, { requestId, nextCursor, headers: { "Cache-Control": "no-store" } });
}
