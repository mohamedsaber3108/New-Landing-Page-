// R14c: FAQ text (lib/content/faq.ts, migration 0013).
//   GET    ?locale=                          -> built-in, published and draft text (pages:view)
//   PUT    { locale, items, reason }         -> save the draft (pages:edit-draft, audited)
//   DELETE { locale, reason }                -> discard the draft (pages:edit-draft, audited)
//   POST   { locale, action, reason }        -> "publish" the draft, or "reset" to the built-in text
//                                               (pages:publish, Super Admin, step-up)
// Every write is audited FIRST (no entry, no change), with a letters-only
// fingerprint of the text, never the text.

import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { builtInFaq, checkFaqShape, deleteFaqEntry, faqFingerprint, faqItemsSchema, readFaqEntry, writeFaqEntry } from "@/lib/content/faq";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const localeSchema = z.enum(["en", "ar"]);
const putSchema = z.object({ locale: localeSchema, items: faqItemsSchema, reason: reasonSchema });
const deleteSchema = z.object({ locale: localeSchema, reason: reasonSchema });
const postSchema = z.object({ locale: localeSchema, action: z.enum(["publish", "reset"]), reason: reasonSchema });

function actorLabel(request: Request): string | null {
  const actor = adminActor(request);
  if (!actor) return null;
  return actor.type === "staff" ? `staff:${actor.id}` : actor.type;
}

async function body(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

function invalid(error: z.ZodError, requestId: string, other: string) {
  const badReason = error.issues.some((i) => i.path[0] === "reason");
  return fail({ code: "validation_failed", message: badReason ? REASON_MESSAGE : other, requestId });
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/content/faq"]);
  if (denied) return denied;
  const locale = localeSchema.safeParse(new URL(request.url).searchParams.get("locale"));
  if (!locale.success) return fail({ code: "validation_failed", message: "Give locale en or ar.", requestId });
  const draft = await readFaqEntry(locale.data, "draft");
  const published = await readFaqEntry(locale.data, "published");
  if (!draft.ok || !published.ok) return fail({ code: "dependency_unavailable", message: "Page text store is unavailable. Apply migration 0013.", requestId });
  return ok({ locale: locale.data, builtIn: builtInFaq(locale.data), published: published.entry, draft: draft.entry }, { requestId, headers: NO_STORE });
}

export async function PUT(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PUT /api/v1/admin/content/faq"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === undefined) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = putSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, requestId, "Every question and answer needs text, within the length limits.");
  const live = await readFaqEntry(parsed.data.locale, "published");
  const shape = checkFaqShape(parsed.data.locale, parsed.data.items, live.ok ? live.entry?.items.length : undefined);
  if (shape) return fail({ code: "validation_failed", message: shape, requestId });
  const before = await readFaqEntry(parsed.data.locale, "draft");
  if (!before.ok) return fail({ code: before.error.code, message: before.error.message, requestId });
  const target = {
    action: "pages:edit-draft" as const, targetType: "page_text", targetId: `faq:${parsed.data.locale}`,
    before: { draft: before.entry ? await faqFingerprint(before.entry.items) : null },
    after: { draft: await faqFingerprint(parsed.data.items) },
    reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const w = await writeFaqEntry(parsed.data.locale, "draft", parsed.data.items, actorLabel(request));
  if (!w.ok) { await auditFailed(request, requestId, target); return fail({ code: w.error.code, message: w.error.message, requestId }); }
  return ok({ saved: true }, { requestId, headers: NO_STORE });
}

export async function DELETE(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["DELETE /api/v1/admin/content/faq"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === undefined) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = deleteSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, requestId, "Give locale en or ar.");
  const before = await readFaqEntry(parsed.data.locale, "draft");
  if (!before.ok) return fail({ code: before.error.code, message: before.error.message, requestId });
  if (!before.entry) return ok({ deleted: false }, { requestId, headers: NO_STORE });
  const target = {
    action: "pages:edit-draft" as const, targetType: "page_text", targetId: `faq:${parsed.data.locale}`,
    before: { draft: await faqFingerprint(before.entry.items) }, after: { draft: null }, reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const d = await deleteFaqEntry(parsed.data.locale, "draft");
  if (!d.ok) { await auditFailed(request, requestId, target); return fail({ code: d.error.code, message: d.error.message, requestId }); }
  return ok({ deleted: true }, { requestId, headers: NO_STORE });
}

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/content/faq"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === undefined) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = postSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, requestId, "Give locale en or ar and action publish or reset.");
  const { locale, action, reason } = parsed.data;
  const draft = await readFaqEntry(locale, "draft");
  const published = await readFaqEntry(locale, "published");
  if (!draft.ok || !published.ok) return fail({ code: "dependency_unavailable", message: "Page text store is unavailable. Apply migration 0013.", requestId });
  if (action === "publish" && !draft.entry) return fail({ code: "conflict", message: "There is no saved draft to publish.", requestId });
  if (action === "reset" && !published.entry) return ok({ reset: false }, { requestId, headers: NO_STORE });
  const target = {
    action: "pages:publish" as const, targetType: "page_text", targetId: `faq:${locale}`,
    before: { published: published.entry ? await faqFingerprint(published.entry.items) : null },
    after: { published: action === "publish" ? await faqFingerprint(draft.entry!.items) : null },
    reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const w = action === "publish"
    ? await writeFaqEntry(locale, "published", draft.entry!.items, actorLabel(request))
    : await deleteFaqEntry(locale, "published");
  if (!w.ok) { await auditFailed(request, requestId, target); return fail({ code: w.error.code, message: w.error.message, requestId }); }
  if (action === "publish") await deleteFaqEntry(locale, "draft");
  return ok(action === "publish" ? { published: true } : { reset: true }, { requestId, headers: NO_STORE });
}
