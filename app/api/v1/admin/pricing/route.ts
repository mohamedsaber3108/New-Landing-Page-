// Plans and prices: one document with a draft, a published copy and history (migration 0017).
//   GET    ?check=1                                    -> published, draft, last versions, warnings, preflight (pricing:view)
//   GET    ?preview=IN&lang=ar[&version=]              -> the saved draft (or one version) as a visitor from that country sees it
//   PUT    { content | seed: true, revision, reason }  -> save the whole draft (pricing:edit-draft, audited)
//   DELETE { reason }                                  -> discard the draft (pricing:edit-draft, audited)
//   POST   { action, revision?, version?, reason }     -> "publish" the draft or "restore" a version (pricing:publish, step-up)
// Every write is audited FIRST, with the list of changes. Prices are not personal data, so the numbers are kept.
import { z } from "zod";
import seed from "@/data/pricing-seed.json";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { REASON_MESSAGE, reasonSchema } from "@/lib/api/reason";
import { ROUTE_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";
import { blocking, preflight } from "@/lib/pricing/preflight";
import { buttonFacts, needsOwner, removedId, restartedOffer, withUsedOffers } from "@/lib/pricing/admin";
import { changes, summary } from "@/lib/pricing/diff";
import { checks } from "@/lib/pricing/checks";
import { fxStatus, getRates } from "@/lib/pricing/fx";
import { isCountry } from "@/lib/pricing/regions";
import { plansView } from "@/lib/pricing/view";
import { catalogueSchema, firstIssue, fromSeed, type Catalogue } from "@/lib/pricing/schema";
import { deleteDraft, listVersions, publishCatalogue, readCatalogue, readVersion, saveDraft } from "@/lib/pricing/store";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BYTES = 400_000;

const putSchema = z.object({ content: z.unknown().optional(), seed: z.literal(true).optional(), revision: z.number().int().min(0), reason: reasonSchema });
const deleteSchema = z.object({ reason: reasonSchema });
const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish"), revision: z.number().int().min(1), reason: reasonSchema }),
  z.object({ action: z.literal("restore"), version: z.number().int().min(1), reason: reasonSchema }),
]);

const by = (request: Request): string | null => { const a = adminActor(request); return !a ? null : a.type === "staff" ? `staff:${a.id}` : a.type; };
/** The break-glass token has full access, like everywhere else. */
const isOwner = (request: Request): boolean => { const a = adminActor(request); return !!a && (a.type !== "staff" || roleHas(a.role, "pricing:publish")); };
const unavailable = (requestId: string) => fail({ code: "dependency_unavailable", message: "The plans store is unavailable. Apply migration 0017.", requestId });
const invalid = (message: string, requestId: string) => fail({ code: "validation_failed", message, requestId });
const conflict = (message: string, requestId: string) => fail({ code: "conflict", message, requestId });

async function readBody<T>(request: Request, schema: z.ZodType<T>, requestId: string, message: string): Promise<{ data: T } | { res: Response }> {
  const text = await request.text();
  if (text.length > MAX_BYTES) return { res: invalid("The catalogue is too large.", requestId) };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { res: fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId }) }; }
  const p = schema.safeParse(raw);
  if (p.success) return { data: p.data };
  return { res: invalid(p.error.issues.some((i) => i.path[0] === "reason") ? REASON_MESSAGE : message, requestId) };
}

/** The saved draft, else what is published. */
async function savedOrLive(): Promise<Catalogue | null> {
  for (const state of ["draft", "published"] as const) { const r = await readCatalogue(state); if (r.ok && r.entry) return r.entry.content; }
  return null;
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/pricing"]);
  if (denied) return denied;
  const q = new URL(request.url).searchParams;
  if (q.has("preview")) {
    const stored = q.has("version") ? await readVersion(Number(q.get("version"))) : await savedOrLive();
    if (!stored) return conflict("There is nothing to preview.", requestId);
    const region = q.get("preview");
    return ok({ view: plansView(stored, { region: isCountry(region) ? region : stored.settings.defaultRegion, lang: q.get("lang") === "ar" ? "ar" : "en", rates: await getRates(), draft: true }) }, { requestId, headers: NO_STORE });
  }
  const [published, draft, versions, fx] = await Promise.all([readCatalogue("published"), readCatalogue("draft"), listVersions(), fxStatus()]);
  if (!published.ok || !draft.ok || !versions.ok || !fx) return unavailable(requestId);
  const current = draft.entry?.content ?? published.entry?.content ?? null;
  const facts = { ratesFresh: fx.fresh, buttonWorks: current && q.get("check") === "1" ? await buttonFacts(current.products) : {} };
  return ok({
    published: published.entry, draft: draft.entry, versions: versions.versions,
    changes: draft.entry ? changes(published.entry?.content ?? null, draft.entry.content) : [],
    warnings: current ? checks(current, fx.egpInfo) : [],
    preflight: current ? Object.fromEntries(current.products.map((p) => [p.id, preflight(current, p, facts)])) : {},
    buttonsChecked: q.get("check") === "1",
  }, { requestId, headers: NO_STORE });
}

export async function PUT(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["PUT /api/v1/admin/pricing"]);
  if (denied) return denied;
  const b = await readBody(request, putSchema, requestId, "Give the catalogue, its revision and a reason.");
  if ("res" in b) return b.res;
  const { revision, reason } = b.data;
  const [published, draft] = await Promise.all([readCatalogue("published"), readCatalogue("draft")]);
  if (!published.ok || !draft.ok) return unavailable(requestId);
  if ((draft.entry?.revision ?? 0) !== revision) return conflict("Somebody saved this draft after you opened it. Load it again, then repeat your change.", requestId);
  const before = draft.entry?.content ?? published.entry?.content ?? null;
  let next: Catalogue;
  if (b.data.seed) {
    if (before) return conflict("There is a catalogue already. The starting plans load only once.", requestId);
    next = fromSeed(seed);
  } else {
    const parsed = catalogueSchema.safeParse(b.data.content);
    if (!parsed.success) return invalid(firstIssue(parsed.error, b.data.content), requestId);
    next = { ...parsed.data, usedOffers: published.entry?.content.usedOffers ?? [] };
  }
  const gone = removedId(published.entry?.content ?? null, next);
  if (gone) return invalid(`${gone}: this was published before, so it can be hidden but not deleted.`, requestId);
  const owner = isOwner(request) ? null : needsOwner(before, next);
  if (owner) return fail({ code: "forbidden", message: `${owner}: only a Super Admin can change this.`, requestId });
  const restarted = restartedOffer(published.entry?.content ?? null, next);
  if (restarted) return invalid(`${restarted}: this offer ended. Make a new offer with a new id.`, requestId);

  const target = { action: "pricing:edit-draft" as const, targetType: "pricing", targetId: "catalogue", before: { revision }, after: { revision: revision + 1, changes: summary(changes(before, next)) }, reason };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const saved = await saveDraft(next, revision, by(request));
  if (saved.ok) return ok({ saved: true, revision: saved.revision }, { requestId, headers: NO_STORE });
  await auditFailed(request, requestId, target);
  return saved.stale ? conflict("Somebody saved this draft after you opened it. Load it again, then repeat your change.", requestId) : unavailable(requestId);
}

export async function DELETE(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["DELETE /api/v1/admin/pricing"]);
  if (denied) return denied;
  const b = await readBody(request, deleteSchema, requestId, "Give a reason.");
  if ("res" in b) return b.res;
  const draft = await readCatalogue("draft");
  if (draft.ok && !draft.entry) return ok({ deleted: false }, { requestId, headers: NO_STORE });
  const target = { action: "pricing:edit-draft" as const, targetType: "pricing", targetId: "catalogue", before: { revision: draft.ok ? draft.entry!.revision : null }, after: { draft: null }, reason: b.data.reason };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  if (await deleteDraft()) return ok({ deleted: true }, { requestId, headers: NO_STORE });
  await auditFailed(request, requestId, target);
  return unavailable(requestId);
}

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/pricing"]);
  if (denied) return denied;
  const b = await readBody(request, postSchema, requestId, "Give an action (publish with revision, or restore with version) and a reason.");
  if ("res" in b) return b.res;
  const [published, draft, fx] = await Promise.all([readCatalogue("published"), readCatalogue("draft"), fxStatus()]);
  if (!published.ok || !draft.ok || !fx) return unavailable(requestId);
  const live = published.entry?.content ?? null;
  let next: Catalogue | null;
  if (b.data.action === "publish") {
    if (!draft.entry) return conflict("There is no saved draft to publish.", requestId);
    if (draft.entry.revision !== b.data.revision) return conflict("The draft changed after you opened it. Read it again before you publish.", requestId);
    next = draft.entry.content;
  } else {
    next = await readVersion(b.data.version);
    if (!next) return conflict("That version is not available.", requestId);
    const gone = removedId(live, next);
    if (gone) return conflict(`${gone}: it was added after that version. Hide it in a draft instead.`, requestId);
  }
  const restarted = restartedOffer(live, next);
  if (restarted) return invalid(`${restarted}: this offer ended. Make a new offer with a new id.`, requestId);
  const facts = { ratesFresh: fx.fresh, buttonWorks: await buttonFacts(next.products.filter((p) => p.pricesPublic)) };
  const stop = blocking(next, live, facts)[0];
  if (stop) return conflict(`Prices of ${stop.product} cannot show yet: ${stop.line}.`, requestId);
  next = withUsedOffers(live, next);
  const lines = changes(live, next);
  const text = summary(lines, 4000);
  const target = { action: "pricing:publish" as const, targetType: "pricing", targetId: "catalogue", before: { revision: published.entry?.revision ?? 0 }, after: { action: b.data.action, changes: summary(lines) }, reason: b.data.reason };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  if (await publishCatalogue(next, text, by(request), b.data.action === "publish")) {
    return ok(b.data.action === "publish" ? { published: true } : { restored: true }, { requestId, headers: NO_STORE });
  }
  await auditFailed(request, requestId, target);
  return unavailable(requestId);
}
