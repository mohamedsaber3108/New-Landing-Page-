// Staff policy management (ref 02 §6/§27). Gated by USAM_ADMIN_TOKEN.
//   GET  ?type=<policyType>   -> if type given, version history for that policy;
//                                otherwise an overview of all policies.
//   POST { policyType, locale, version, effectiveAt?, materialChange?, content? }
//                             -> publish a reviewed version (previous kept).
//
// Publishing never overwrites a live policy file in place: prior versions are
// retained in policy_publications and the public pages/API resolve the current
// published version, falling back to the built-in draft baseline.

import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { z } from "zod";
import { listPolicyHistory, listPolicyOverview, publishPolicy, resolvePolicy } from "@/lib/legal/store";
import { POLICY_TYPES, getPolicy, localizedPolicy, type Locale, type PolicyType } from "@/lib/legal/policies";
import { checkDraftStructure, deleteDraft, draftToContent, readDraft, textFingerprint } from "@/lib/legal/drafts";

export const dynamic = "force-dynamic";

// Staff data: never cached by a browser or proxy (same as the outbox route).
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/policies"]);
  if (denied) return denied;

  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const preview = url.searchParams.get("preview");

  if (type) {
    if (!(POLICY_TYPES as string[]).includes(type)) {
      return fail({ code: "not_found", message: `Unknown policy type "${type}".`, requestId });
    }
    // Protected draft preview: staff can view the full (possibly draft) policy
    // text per locale with preview:true, so unpublished wording is reviewable
    // here WITHOUT being presented publicly as a final policy.
    if (preview) {
      const locale: Locale = url.searchParams.get("locale") === "ar" ? "ar" : "en";
      // ?preview=builtin: the built-in text itself, the exact text Publish makes live
      // (judges PR #63), even when another release is live now.
      if (preview === "builtin") {
        const base = getPolicy(type);
        return ok({ preview: true, builtin: true, policy: base ? localizedPolicy(base, locale) : null }, { requestId, headers: NO_STORE });
      }
      const doc = await resolvePolicy(type as PolicyType, locale, { preview: true });
      return ok({ preview: true, policy: doc }, { requestId, headers: NO_STORE });
    }
    const history = await listPolicyHistory(type as PolicyType);
    return ok({ policyType: type, history }, { requestId, headers: NO_STORE });
  }
  const overview = await listPolicyOverview();
  return ok({ policies: overview }, { requestId, headers: NO_STORE });
}

const publishSchema = z.object({
  policyType: z.enum(POLICY_TYPES as [string, ...string[]]),
  locale: z.enum(["en", "ar"]),
  version: z.string().trim().min(1).max(60),
  reason: reasonSchema, // LM-ADM-13: required, 5 to 200 characters, trimmed
  effectiveAt: z.string().trim().max(40).nullish(),
  materialChange: z.boolean().optional(),
  content: z.record(z.string(), z.unknown()).optional(),
  // R13c: publish the saved draft text for this policy and language (then the draft is removed).
  fromDraft: z.boolean().optional(),
  // No publishedBy: the publisher is always the signed-in actor. zod drops unknown keys.
});

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/policies"]);
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = publishSchema.safeParse(raw);
  if (!parsed.success) {
    const badReason = parsed.error.issues.some((i) => i.path[0] === "reason");
    return fail({ code: "validation_failed", message: badReason ? REASON_MESSAGE : "Invalid publish request.", requestId });
  }

  // R13c: fromDraft takes the saved draft text (built-in sections kept, with their
  // pending marks); it cannot be combined with a content body.
  let draftContent: Record<string, unknown> | undefined;
  let draftFingerprint: string | undefined;
  if (parsed.data.fromDraft) {
    if (parsed.data.content) return fail({ code: "validation_failed", message: "Send either content or fromDraft, not both.", requestId });
    const saved = await readDraft(parsed.data.policyType as PolicyType, parsed.data.locale);
    if (!saved.ok) return fail({ code: saved.error.code, message: saved.error.message, requestId });
    if (!saved.draft) return fail({ code: "conflict", message: "There is no saved draft for this policy and language.", requestId });
    const structure = checkDraftStructure(parsed.data.policyType as PolicyType, saved.draft.text);
    if (structure) return fail({ code: "conflict", message: structure, requestId });
    draftContent = draftToContent(parsed.data.policyType as PolicyType, parsed.data.locale, saved.draft.text);
    draftFingerprint = await textFingerprint(saved.draft.text);
  }

  // Sensitive action (L-A2): the audit entry is written first; no entry, no publish.
  const target = { action: "policies:publish" as const, targetType: "policy", targetId: `${parsed.data.policyType}:${parsed.data.locale}` };
  const after = {
    version: parsed.data.version, materialChange: parsed.data.materialChange ?? false, effectiveAt: parsed.data.effectiveAt ?? null,
    ...(draftFingerprint ? { fromDraft: draftFingerprint } : {}),
  };
  const auditDenied = await auditSensitive(request, requestId, { ...target, after, reason: parsed.data.reason });
  if (auditDenied) return auditDenied;

  const result = await publishPolicy({
    policyType: parsed.data.policyType as PolicyType,
    locale: parsed.data.locale,
    version: parsed.data.version,
    effectiveAt: parsed.data.effectiveAt ?? null,
    materialChange: parsed.data.materialChange,
    content: (draftContent ?? parsed.data.content) as never,
    // Who published: always the signed-in actor, never a caller-supplied name (judges PR #63 low).
    publishedBy: publisherOf(request),
  });
  if (!result.ok) {
    await auditFailed(request, requestId, { ...target, after, reason: parsed.data.reason });
    return fail({ code: "internal_error", message: result.message, requestId });
  }
  // The draft is now the live text: remove it, so the editor starts from what is published.
  if (draftContent) await deleteDraft(parsed.data.policyType as PolicyType, parsed.data.locale);
  return ok({ published: true, version: result.version, ...(draftContent ? { fromDraft: true } : {}) }, { status: 201, requestId, headers: NO_STORE });
}

function publisherOf(request: Request): string | null {
  const actor = adminActor(request);
  if (actor?.type === "staff") return "staff:" + actor.id;
  if (actor?.type === "break_glass") return "break_glass";
  return null;
}
