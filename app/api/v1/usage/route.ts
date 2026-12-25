// Phase 7.8: anonymous tool counts. POST stores only a fixed event, day and language.
// No person, IP, cookie, user agent or typed text is accepted. GET is staff-only for the admin card.
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { usageDays } from "@/db/schema";
import { adminActor, authorizeAdmin } from "@/lib/api/admin-auth";
import { fail, newRequestId, ok } from "@/lib/api/envelope";
import { ROUTE_PERMISSIONS } from "@/lib/api/staff-permissions";
import { rateLimit } from "@/lib/api/rate-limit";

export const dynamic = "force-dynamic";
const EVENTS = ["finder_started","finder_finished","task_finished","offer_check_used","price_tool_used","finish_date_used","template_used","plan_matched","plan_button_pressed"] as const;
const eventSchema = z.object({ event: z.enum(EVENTS), locale: z.enum(["en","ar"]) }).strict();
const day = () => new Date().toISOString().slice(0, 10);

export async function POST(request: Request) {
  const requestId = newRequestId();
  const limited = rateLimit(request, "publicUsage", requestId);
  if (limited) return limited;
  const body = eventSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail({ code: "validation_failed", message: "Give a known event and language.", requestId });
  try {
    const db = getDb();
    const d = day();
    await db.insert(usageDays).values({ day: d, event: body.data.event, locale: body.data.locale, count: 0 }).onConflictDoNothing();
    await db.update(usageDays).set({ count: sql`${usageDays.count} + 1` }).where(and(eq(usageDays.day, d), eq(usageDays.event, body.data.event), eq(usageDays.locale, body.data.locale)));
    return ok({ recorded: true }, { requestId, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail({ code: "dependency_unavailable", message: "Usage store is unavailable.", requestId });
  }
}

export async function GET(request: Request) {
  const requestId = newRequestId();
  const denied = await authorizeAdmin(request, requestId, ROUTE_PERMISSIONS["GET /api/v1/usage"]);
  if (denied) return denied;
  void adminActor(request);
  try {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const rows = await getDb().select({ day: usageDays.day, event: usageDays.event, locale: usageDays.locale, count: usageDays.count }).from(usageDays).where(gte(usageDays.day, since)).orderBy(desc(usageDays.day)).limit(5000);
    return ok({ since, rows }, { requestId, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail({ code: "dependency_unavailable", message: "Usage store is unavailable. Apply migration 0018.", requestId });
  }
}
