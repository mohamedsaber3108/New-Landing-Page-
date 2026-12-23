// P6: editable page text with a draft, a preview in both languages, publishing and history (migration 0015).
//   GET    ?key=                                  -> built-in, published, draft text and the last versions (pages:view)
//   PUT    { key, values: { en, ar }, reason }    -> save the draft for both languages (pages:edit-draft, audited)
//   DELETE { key, reason }                        -> discard the draft (pages:edit-draft, audited)
//   POST   { key, action, reason, at? }           -> "publish" the draft, "restore" the version published at `at`,
//                                                    or "reset" to the built-in text (pages:publish, Super Admin, step-up)
// Publishing needs every required field filled in BOTH languages. Every write is audited FIRST
// (no entry, no change), with a letters-only fingerprint of the text, never the text.
import { z } from "zod";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { LANGS, cleanValues, contentKeyDef, validateValues, type ContentKeyDef, type Lang, type Values } from "@/lib/content/registry";
import { fingerprint } from "@/lib/content/fingerprint";
import { addVersion, deleteEntry, effectiveValues, listVersions, readEntry, writeEntry } from "@/lib/content/store";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const keySchema = z.string().min(1).max(40);
const valuesSchema = z.record(z.string(), z.string().max(2000));
const putSchema = z.object({ key: keySchema, values: z.object({ en: valuesSchema, ar: valuesSchema }), reason: reasonSchema });
const deleteSchema = z.object({ key: keySchema, reason: reasonSchema });
const postSchema = z.object({ key: keySchema, action: z.enum(["publish", "restore", "reset"]), at: z.string().max(40).optional(), reason: reasonSchema });

const label = (request: Request): string | null => {
  const actor = adminActor(request);
  if (!actor) return null;
  return actor.type === "staff" ? `staff:${actor.id}` : actor.type;
};
const body = async (request: Request): Promise<unknown> => { try { return await request.json(); } catch { return undefined; } };
const invalid = (error: z.ZodError, requestId: string, other: string) =>
  fail({ code: "validation_failed", message: error.issues.some((i) => i.path[0] === "reason") ? REASON_MESSAGE : other, requestId });
const unavailable = (requestId: string) => fail({ code: "dependency_unavailable", message: "Page text store is unavailable. Apply migration 0015.", requestId });

/** Shared fields (links, dates) are one value: the English one is used for both languages. */
function unify(def: ContentKeyDef, v: Record<Lang, Values>): Record<Lang, Values> {
  const out = { en: { ...v.en }, ar: { ...v.ar } };
  for (const f of def.fields) if (f.shared) out.ar[f.name] = out.en[f.name] ?? "";
  return out;
}

function check(def: ContentKeyDef, v: Record<Lang, Values>): string | null {
  for (const l of LANGS) {
    const e = validateValues(def, v[l]);
    if (e) return `${l === "ar" ? "Arabic" : "English"}: ${e}`;
  }
  return null;
}

async function readBoth(def: ContentKeyDef, state: "draft" | "published"): Promise<{ ok: true; value: Record<Lang, Values> | null } | { ok: false }> {
  const en = await readEntry(def, "en", state);
  const ar = await readEntry(def, "ar", state);
  if (!en.ok || !ar.ok) return { ok: false };
  if (!en.entry && !ar.entry) return { ok: true, value: null };
  return { ok: true, value: { en: en.entry?.values ?? {}, ar: ar.entry?.values ?? {} } };
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/content/entry"]);
  if (denied) return denied;
  const def = contentKeyDef(new URL(request.url).searchParams.get("key") ?? "");
  if (!def) return fail({ code: "validation_failed", message: "This text cannot be edited here.", requestId });
  const draft = await readBoth(def, "draft");
  const published = await readBoth(def, "published");
  const versions = await listVersions(def, 10);
  if (!draft.ok || !published.ok || !versions.ok) return unavailable(requestId);
  return ok({
    key: def.key,
    fields: def.fields,
    builtIn: { en: def.builtIn("en"), ar: def.builtIn("ar") },
    published: published.value, draft: draft.value,
    versions: versions.versions.map((v) => ({ id: v.id, locale: v.locale, publishedAt: v.publishedAt, publishedBy: v.publishedBy, values: v.values })),
  }, { requestId, headers: NO_STORE });
}

export async function PUT(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PUT /api/v1/admin/content/entry"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === undefined) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = putSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, requestId, "Give key, values for en and ar, and a reason.");
  const def = contentKeyDef(parsed.data.key);
  if (!def) return fail({ code: "validation_failed", message: "This text cannot be edited here.", requestId });
  const values = unify(def, { en: cleanValues(def, parsed.data.values.en), ar: cleanValues(def, parsed.data.values.ar) });
  const bad = check(def, values);
  if (bad) return fail({ code: "validation_failed", message: bad, requestId });
  const before = await readBoth(def, "draft");
  if (!before.ok) return unavailable(requestId);
  const target = {
    action: "pages:edit-draft" as const, targetType: "page_text", targetId: `site:${def.key}`,
    before: { draft: await fingerprint(before.value) }, after: { draft: await fingerprint(values) }, reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  for (const l of LANGS) {
    const w = await writeEntry(def, l, "draft", values[l], label(request));
    if (!w.ok) { await auditFailed(request, requestId, target); return unavailable(requestId); }
  }
  return ok({ saved: true }, { requestId, headers: NO_STORE });
}

export async function DELETE(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["DELETE /api/v1/admin/content/entry"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === undefined) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = deleteSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, requestId, "Give key and a reason.");
  const def = contentKeyDef(parsed.data.key);
  if (!def) return fail({ code: "validation_failed", message: "This text cannot be edited here.", requestId });
  const before = await readBoth(def, "draft");
  if (!before.ok) return unavailable(requestId);
  if (!before.value) return ok({ deleted: false }, { requestId, headers: NO_STORE });
  const target = {
    action: "pages:edit-draft" as const, targetType: "page_text", targetId: `site:${def.key}`,
    before: { draft: await fingerprint(before.value) }, after: { draft: null }, reason: parsed.data.reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  for (const l of LANGS) {
    const d = await deleteEntry(def, l, "draft");
    if (!d.ok) { await auditFailed(request, requestId, target); return unavailable(requestId); }
  }
  return ok({ deleted: true }, { requestId, headers: NO_STORE });
}

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/content/entry"]);
  if (denied) return denied;
  const raw = await body(request);
  if (raw === undefined) return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  const parsed = postSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, requestId, "Give key, action (publish, restore or reset) and a reason.");
  const def = contentKeyDef(parsed.data.key);
  if (!def) return fail({ code: "validation_failed", message: "This text cannot be edited here.", requestId });
  const { action, reason } = parsed.data;
  const published = await readBoth(def, "published");
  const draft = await readBoth(def, "draft");
  if (!published.ok || !draft.ok) return unavailable(requestId);

  let next: Record<Lang, Values> | null = null;
  if (action === "publish") {
    if (!draft.value) return fail({ code: "conflict", message: "There is no saved draft to publish.", requestId });
    const eff = await effectiveValues(def, "published");
    if (!eff.ok) return unavailable(requestId);
    // A language with no draft keeps what it shows now; both languages must be complete.
    next = unify(def, {
      en: { ...eff.byLocale.en, ...draft.value.en },
      ar: { ...eff.byLocale.ar, ...draft.value.ar },
    });
  } else if (action === "restore") {
    const versions = await listVersions(def, 30);
    if (!versions.ok) return unavailable(requestId);
    const at = versions.versions.filter((v) => v.publishedAt === parsed.data.at);
    const en = at.find((v) => v.locale === "en");
    const ar = at.find((v) => v.locale === "ar");
    if (!en || !ar) return fail({ code: "conflict", message: "That version is not available.", requestId });
    next = { en: en.values, ar: ar.values };
  } else if (!published.value) {
    return ok({ reset: false }, { requestId, headers: NO_STORE });
  }
  if (next) {
    const bad = check(def, next);
    if (bad) return fail({ code: "validation_failed", message: `Not published. ${bad}`, requestId });
  }
  const target = {
    action: "pages:publish" as const, targetType: "page_text", targetId: `site:${def.key}`,
    before: { published: await fingerprint(published.value) }, after: { published: await fingerprint(next) }, reason,
  };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const by = label(request);
  if (next) {
    const stamp = new Date().toISOString();
    for (const l of LANGS) {
      const w = await writeEntry(def, l, "published", next[l], by);
      if (!w.ok) { await auditFailed(request, requestId, target); return unavailable(requestId); }
    }
    for (const l of LANGS) {
      // Same time for both languages, so a restore can pick the pair.
      const v = await addVersion(def, l, next[l], by, stamp);
      if (!v.ok) { await auditFailed(request, requestId, target); return unavailable(requestId); }
    }
    if (action === "publish") for (const l of LANGS) await deleteEntry(def, l, "draft");
    return ok(action === "publish" ? { published: true } : { restored: true }, { requestId, headers: NO_STORE });
  }
  for (const l of LANGS) {
    const d = await deleteEntry(def, l, "published");
    if (!d.ok) { await auditFailed(request, requestId, target); return unavailable(requestId); }
  }
  return ok({ reset: true }, { requestId, headers: NO_STORE });
}
