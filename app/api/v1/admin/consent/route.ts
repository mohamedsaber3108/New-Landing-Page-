// Staff consent-evidence view (ref 02 §5/§27). Permission consent:view.
//   GET -> aggregate counts by event type + status, and by policy version, so
//          staff can see coverage and withdrawals. Counts only: no actor, no
//          subject reference, no per-person rows.
// The old ?ref=<reference> lookup returned full event rows with the actor and
// no screen used it (judges, PR #44), so it is removed: a ref asks for 422.

import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { getDb } from "@/db";
import { consentEvents } from "@/db/schema";
import { sql } from "drizzle-orm";
import type { Db } from "@/lib/api/idempotency";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/consent"]);
  if (denied) return denied;

  if (new URL(request.url).searchParams.has("ref")) {
    return fail({ code: "validation_failed", message: "ref is not supported: this endpoint returns counts only.", requestId });
  }

  let db: Db;
  try {
    db = getDb() as unknown as Db;
  } catch {
    return fail({
      code: "dependency_unavailable",
      message: "Database binding `DB` is not configured.",
      requestId,
    });
  }

  try {
    const byType = await db
      .select({
        eventType: consentEvents.eventType,
        status: consentEvents.status,
        count: sql<number>`count(*)`,
      })
      .from(consentEvents)
      .groupBy(consentEvents.eventType, consentEvents.status);

    const byVersion = await db
      .select({
        policyType: consentEvents.policyType,
        policyVersion: consentEvents.policyVersion,
        count: sql<number>`count(*)`,
      })
      .from(consentEvents)
      .groupBy(consentEvents.policyType, consentEvents.policyVersion);

    return ok({ byType, byVersion }, { requestId, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail({
      code: "dependency_unavailable",
      message: "Consent evidence store is unavailable. Apply the latest migration to D1.",
      requestId,
    });
  }
}
