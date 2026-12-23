// P6.6: internal notes on a lead (migration 0016).
//   GET  ?leadId=          -> the notes, newest first (leads:view; the read is audited)
//   POST { leadId, body }  -> add a note (leads:update-status; audited FIRST with a fingerprint, never the text)
// @Name mentions are matched to active staff and stored as ids.
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { adminActor, auditFailed, auditSensitive, authorizeAdmin } from "@/lib/api/admin-auth";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { addNote, leadExists, listNotes, noteSchema } from "@/lib/api/lead-notes";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function fingerprint(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const letters = "abcdefghijklmnop";
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => letters[b >> 4] + letters[b & 15]).join("");
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/admin/leads/notes"]);
  if (denied) return denied;
  const leadId = Number.parseInt(new URL(request.url).searchParams.get("leadId") ?? "", 10);
  if (!Number.isInteger(leadId) || leadId < 1) return fail({ code: "validation_failed", message: "Give leadId.", requestId });
  const r = await listNotes(leadId);
  if (!r.ok) return fail({ code: r.error.code, message: r.error.message, requestId });
  return ok({ notes: r.notes }, { requestId, headers: NO_STORE });
}

export async function POST(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["POST /api/v1/admin/leads/notes"]);
  if (denied) return denied;
  let raw: unknown;
  try { raw = await request.json(); } catch { return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId }); }
  const parsed = noteSchema.safeParse(raw);
  if (!parsed.success) return fail({ code: "validation_failed", message: "A note needs text (up to 2000 characters).", requestId });
  if (/[<>]/.test(parsed.data.body)) return fail({ code: "validation_failed", message: "Plain text only.", requestId });
  const lead = await leadExists(parsed.data.leadId);
  if (!lead.ok) return fail({ code: lead.error.code, message: lead.error.message, requestId });
  if (!lead.exists) return fail({ code: "not_found", message: "No lead with that id.", requestId });
  const target = { action: "leads:update-status" as const, targetType: "lead_note", targetId: lead.reference ?? String(parsed.data.leadId), after: { note: await fingerprint(parsed.data.body) }, reason: "note added" };
  const auditDenied = await auditSensitive(request, requestId, target);
  if (auditDenied) return auditDenied;
  const actor = adminActor(request);
  const r = await addNote(parsed.data.leadId, actor?.type === "staff" ? actor.id : null, parsed.data.body);
  if (!r.ok) { await auditFailed(request, requestId, target); return fail({ code: r.error.code, message: r.error.message, requestId }); }
  return ok({ added: true, mentions: r.mentions }, { requestId, headers: NO_STORE });
}
