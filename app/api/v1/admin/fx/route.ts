// Exchange rates for staff. The rates themselves stay in the admin.
//   GET                                              -> age, source, manual rates, large moves that wait (pricing:view)
//   POST { action: "refresh" | "manual" | "auto", currency?, perUsd?, reason } -> pricing:publish, step-up, audited
import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { fxStatus, refreshRates, setAutomaticRate, setManualRate } from "@/lib/pricing/fx";
import { CONVERTED_CURRENCIES } from "@/lib/pricing/regions";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const currency = z.string().refine((c) => CONVERTED_CURRENCIES.includes(c));
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("refresh"), reason: reasonSchema }),
  z.object({ action: z.literal("manual"), currency, perUsd: z.number().positive().max(10_000_000), reason: reasonSchema }),
  z.object({ action: z.literal("auto"), currency, reason: reasonSchema }),
]);
const unavailable = (requestId: string) => fail({ code: "dependency_unavailable", message: "Exchange rates are unavailable now.", requestId });

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/fx"]);
  if (denied) return denied;
  const status = await fxStatus();
  return status ? ok({ ...status, currencies: CONVERTED_CURRENCIES }, { requestId, headers: NO_STORE }) : unavailable(requestId);
}

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/fx"]);
  if (denied) return denied;
  let raw: unknown;
  try { raw = await request.json(); } catch { return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId }); }
  const p = schema.safeParse(raw);
  if (!p.success) return fail({ code: "validation_failed", message: p.error.issues.some((i) => i.path[0] === "reason") ? REASON_MESSAGE : "Give an action, and for a rate its currency (never EGP) and a positive number.", requestId });
  const d = p.data;
  const target = {
    action: "pricing:publish" as const, targetType: "fx_rate", targetId: d.action === "refresh" ? "all" : d.currency,
    before: null, after: { action: d.action, ...(d.action === "manual" ? { perUsd: d.perUsd } : {}) }, reason: d.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const done = d.action === "refresh" ? await refreshRates(Date.now(), true) : d.action === "manual" ? await setManualRate(d.currency, d.perUsd) : await setAutomaticRate(d.currency);
  if (done) return ok({ done: true }, { requestId, headers: NO_STORE });
  await auditFailed(request, requestId, target);
  return unavailable(requestId);
}
