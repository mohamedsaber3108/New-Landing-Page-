// POST /api/v1/admin/outbox/process — manually drain due outbox events.
//
// This is an operations endpoint. Until a real staff identity system exists, it
// is gated by a shared admin token (env USAM_ADMIN_TOKEN) and FAILS CLOSED when
// that token is not configured — a public URL must be denied by the server, not
// merely hidden. A future Cloudflare Cron/Queue consumer can call the same
// `processOutboxBatch()` without this HTTP gate.

import { newRequestId, ok } from "@/lib/api/envelope";
import { auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { processOutboxBatch } from "@/lib/api/outbox-worker";

export const dynamic = "force-dynamic";

const BATCH = 50;

export async function POST(request: Request) {
  const requestId = newRequestId();

  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/outbox/process"]);
  if (denied) return denied;

  // outbox:retry is an audited write (R13b): this route writes its own required
  // entry before sending anything. No entry, no run.
  const auditDenied = await auditSensitive(request, requestId, { action: "outbox:retry", targetType: "outbox", after: { run: "batch", limit: BATCH } });
  if (auditDenied) return auditDenied;

  const result = await processOutboxBatch({ limit: BATCH });
  return ok(result, { requestId });
}
