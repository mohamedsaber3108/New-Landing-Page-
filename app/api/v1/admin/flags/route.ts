// R14a: site switches (lib/flags.ts, migration 0012). Super Admin only.
//   GET                               -> every switch: value, default in use or stored, who and when (flags:view)
//   PATCH { key, enabled, reason }    -> change one (flags:manage, step-up, reason)
//
// PATCH is a sensitive action (ADMIN.md s.5): the audit entry (switch, before,
// after, reason) is written FIRST; no entry, no change.

import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { FLAG_KEYS, type FlagKey } from "@/lib/flags";
import { readFlagStates, writeFlag } from "@/lib/api/site-flags";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const patchSchema = z.object({ key: z.enum(FLAG_KEYS as [FlagKey, ...FlagKey[]]), enabled: z.boolean(), reason: reasonSchema });

function actorLabel(request: Request): string | null {
  const actor = adminActor(request);
  if (!actor) return null;
  return actor.type === "staff" ? `staff:${actor.id}` : actor.type;
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/flags"]);
  if (denied) return denied;
  const r = await readFlagStates();
  if (!r.ok) return fail({ code: "dependency_unavailable", message: "Site switches store is unavailable. Apply migration 0012.", requestId });
  return ok({ flags: r.flags }, { requestId, headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PATCH /api/v1/admin/flags"]);
  if (denied) return denied;
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    const badReason = parsed.error.issues.some((i) => i.path[0] === "reason");
    return fail({ code: "validation_failed", message: badReason ? REASON_MESSAGE : "Give a known switch and true or false.", requestId });
  }
  const current = await readFlagStates();
  if (!current.ok) return fail({ code: "dependency_unavailable", message: "Site switches store is unavailable. Apply migration 0012.", requestId });
  const before = current.flags.find((f) => f.key === parsed.data.key)!;
  if (before.enabled === parsed.data.enabled && before.stored) {
    return ok({ key: before.key, enabled: before.enabled, changed: false }, { requestId, headers: NO_STORE });
  }
  const target = {
    action: "flags:manage" as const,
    targetType: "site_flag",
    targetId: parsed.data.key,
    before: { enabled: before.enabled, stored: before.stored },
    after: { enabled: parsed.data.enabled },
    reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const w = await writeFlag(parsed.data.key, parsed.data.enabled, actorLabel(request));
  if (!w.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: w.error.code, message: w.error.message, requestId });
  }
  return ok({ key: parsed.data.key, enabled: parsed.data.enabled, changed: true }, { requestId, headers: NO_STORE });
}
