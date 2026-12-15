// R13c: policy text editing (migration 0011, lib/legal/drafts.ts).
//   GET    ?type=&locale=                      -> the text to edit: the saved draft, else the text in force (policies:view)
//   PUT    { policyType, locale, text, reason } -> save the draft (policies:edit-draft)
//   DELETE { policyType, locale, reason }       -> discard the draft (policies:edit-draft)
//
// Saving and discarding are audited writes: the entry is written FIRST (no
// entry, no change). The entry holds a short fingerprint of the text, never the
// text. Drafts are never public; publishing one is POST /api/v1/admin/policies
// with fromDraft (Super Admin, step-up), after counsel has approved it.

import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { POLICY_TYPES, type PolicyType } from "@/lib/legal/policies";
import { checkDraftStructure, deleteDraft, editableText, policyTextSchema, readDraft, saveDraft, textFingerprint } from "@/lib/legal/drafts";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const typeSchema = z.enum(POLICY_TYPES as [string, ...string[]]);
const localeSchema = z.enum(["en", "ar"]);
const putSchema = z.object({ policyType: typeSchema, locale: localeSchema, text: policyTextSchema, reason: reasonSchema });
const deleteSchema = z.object({ policyType: typeSchema, locale: localeSchema, reason: reasonSchema });

function actorLabel(request: Request): string | null {
  const actor = adminActor(request);
  if (!actor) return null;
  return actor.type === "staff" ? `staff:${actor.id}` : actor.type;
}

async function body(request: Request): Promise<unknown | Response> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/policies/draft"]);
  if (denied) return denied;
  const url = new URL(request.url);
  const type = typeSchema.safeParse(url.searchParams.get("type"));
  const locale = localeSchema.safeParse(url.searchParams.get("locale"));
  if (!type.success || !locale.success) return fail({ code: "validation_failed", message: "Give a known type and locale (en or ar).", requestId });
  const r = await editableText(type.data as PolicyType, locale.data);
  if (!r.ok) return fail({ code: r.error.code, message: r.error.message, requestId });
  return ok({ policyType: type.data, locale: locale.data, source: r.source, text: r.text, updatedBy: r.updatedBy, updatedAt: r.updatedAt }, { requestId, headers: NO_STORE });
}

export async function PUT(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PUT /api/v1/admin/policies/draft"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === null) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = putSchema.safeParse(raw);
  if (!parsed.success) {
    const badReason = parsed.error.issues.some((i) => i.path[0] === "reason");
    return fail({ code: "validation_failed", message: badReason ? REASON_MESSAGE : "Invalid draft: every field needs text, within the length limits.", requestId });
  }
  const type = parsed.data.policyType as PolicyType;
  const structure = checkDraftStructure(type, parsed.data.text);
  if (structure) return fail({ code: "validation_failed", message: structure, requestId });

  const before = await readDraft(type, parsed.data.locale);
  if (!before.ok) return fail({ code: before.error.code, message: before.error.message, requestId });
  const target = {
    action: "policies:edit-draft" as const,
    targetType: "policy_draft",
    targetId: `${type}:${parsed.data.locale}`,
    before: { draft: before.draft ? await textFingerprint(before.draft.text) : null },
    after: { draft: await textFingerprint(parsed.data.text) },
    reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const saved = await saveDraft(type, parsed.data.locale, parsed.data.text, actorLabel(request));
  if (!saved.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: saved.error.code, message: saved.error.message, requestId });
  }
  return ok({ saved: true, fingerprint: target.after.draft }, { requestId, headers: NO_STORE });
}

export async function DELETE(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["DELETE /api/v1/admin/policies/draft"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === null) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = deleteSchema.safeParse(raw);
  if (!parsed.success) {
    const badReason = parsed.error.issues.some((i) => i.path[0] === "reason");
    return fail({ code: "validation_failed", message: badReason ? REASON_MESSAGE : "Give a known type and locale.", requestId });
  }
  const type = parsed.data.policyType as PolicyType;
  const before = await readDraft(type, parsed.data.locale);
  if (!before.ok) return fail({ code: before.error.code, message: before.error.message, requestId });
  if (!before.draft) return ok({ deleted: false }, { requestId, headers: NO_STORE });
  const target = {
    action: "policies:edit-draft" as const,
    targetType: "policy_draft",
    targetId: `${type}:${parsed.data.locale}`,
    before: { draft: await textFingerprint(before.draft.text) },
    after: { draft: null },
    reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const gone = await deleteDraft(type, parsed.data.locale);
  if (!gone.ok) {
    await auditFailed(request, requestId, target);
    return fail({ code: gone.error.code, message: gone.error.message, requestId });
  }
  return ok({ deleted: true }, { requestId, headers: NO_STORE });
}
