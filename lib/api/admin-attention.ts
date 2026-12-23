// Overview "needs attention", 7/30-day trends, "my work" and the last activity (redesign P5).
// Counts and short labels only: no names, e-mails or messages leave this module. Each block is shown
// only to a role that may open the screen it links to, and an unreadable block says so (never 0).
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { adminAudit, enquiries, outboxEvents, privacyRequests } from "@/db/schema";
import { getProductStatus } from "@/lib/status/product-status";
import type { AuditActor } from "./audit";
import { PRIVACY_OPEN_STATUSES, OUTBOX_FAILED_STATUSES } from "./admin-overview";
import { roleHas, type Permission } from "./staff-permissions";

/** Own decisions, stated on the screen next to each number. */
export const LEAD_WAIT_WORKING_DAYS = 2;
export const PRIVACY_ANSWER_DAYS = 30;
export const PRIVACY_WARN_FROM_DAY = 20;
const SCAN_LIMIT = 1000;
const DAY = 86_400_000;

export type AttentionId = "unassigned_leads" | "waiting_leads" | "privacy_deadline" | "failed_outbox" | "products_down";
export type AttentionItem =
  | { id: AttentionId; ok: true; count: number; section: string; search: string }
  | { id: AttentionId; ok: false; section: string; search: string };
export type TrendId = "leads" | "privacy";
export type Trend =
  | { id: TrendId; ok: true; days7: number; before7: number; days30: number; before30: number; section: string; search: string }
  | { id: TrendId; ok: false; section: string; search: string };
export type Activity = { id: number; ts: string; action: string; result: string };
export type Attention = {
  attention: AttentionItem[];
  trends: Trend[];
  mine: { ok: true; count: number; section: string; search: string } | { ok: false; section: string; search: string } | null;
  recent: { ok: true; rows: Activity[] } | { ok: false } | null;
};

type Db = { select: () => { from: (t: unknown) => { orderBy: (o: unknown) => { limit: (n: number) => PromiseLike<unknown[]> } } } };
const db = () => getDb() as unknown as Db;
const latest = async (table: { id: unknown }): Promise<Record<string, unknown>[]> =>
  (await db().select().from(table).orderBy(desc(table.id as never)).limit(SCAN_LIMIT)) as Record<string, unknown>[];

function ms(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const t = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : value.replace(" ", "T") + "Z").getTime();
  return Number.isNaN(t) ? null : t;
}

/** Working days between two moments. The Egyptian weekend (Friday and Saturday) is not counted. */
export function workingDaysBetween(from: number, to: number): number {
  if (to <= from) return 0;
  let n = 0;
  for (let t = from + DAY; t <= to; t += DAY) {
    const d = new Date(t).getUTCDay();
    if (d !== 5 && d !== 6) n++;
  }
  return n;
}

/** Rows created in the last `days` days, and in the `days` before that. */
export function windowCounts(rows: Record<string, unknown>[], days: number, now: number): { current: number; before: number } {
  let current = 0;
  let before = 0;
  for (const r of rows) {
    const t = ms(r.createdAt);
    if (t === null) continue;
    const age = now - t;
    if (age < 0) continue;
    if (age < days * DAY) current++;
    else if (age < 2 * days * DAY) before++;
  }
  return { current, before };
}

const may = (actor: AuditActor, p: Permission) => actor.type === "break_glass" || (actor.type === "staff" && roleHas(actor.role, p));

export async function readAttention(actor: AuditActor | null, now: number = Date.now()): Promise<Attention> {
  const out: Attention = { attention: [], trends: [], mine: null, recent: null };
  if (!actor || actor.type === "anonymous") return out;

  let leads: Record<string, unknown>[] | null = null;
  if (may(actor, "leads:view")) {
    try { leads = await latest(enquiries); } catch { leads = null; }
    const item = (id: AttentionId, search: string, pick: (r: Record<string, unknown>) => boolean): AttentionItem =>
      leads ? { id, ok: true, count: leads.filter(pick).length, section: "leads", search } : { id, ok: false, section: "leads", search };
    out.attention.push(item("unassigned_leads", "?status=received&assignee=none", (r) => r.status === "received" && (r.assignedStaffId ?? null) === null));
    out.attention.push(item("waiting_leads", "?status=received", (r) => {
      const t = ms(r.createdAt);
      return r.status === "received" && t !== null && workingDaysBetween(t, now) > LEAD_WAIT_WORKING_DAYS;
    }));
  }

  let privacy: Record<string, unknown>[] | null = null;
  if (may(actor, "privacy_requests:view")) {
    try { privacy = await latest(privacyRequests); } catch { privacy = null; }
    const open = (r: Record<string, unknown>) => (PRIVACY_OPEN_STATUSES as readonly string[]).includes(String(r.status));
    out.attention.push(privacy
      ? { id: "privacy_deadline", ok: true, section: "privacy", search: "", count: privacy.filter((r) => { const t = ms(r.createdAt); return open(r) && t !== null && now - t >= PRIVACY_WARN_FROM_DAY * DAY; }).length }
      : { id: "privacy_deadline", ok: false, section: "privacy", search: "" });
  }

  if (may(actor, "outbox:view")) {
    try {
      const rows = await latest(outboxEvents);
      out.attention.push({ id: "failed_outbox", ok: true, section: "outbox", search: "", count: rows.filter((r) => (OUTBOX_FAILED_STATUSES as readonly string[]).includes(String(r.status))).length });
    } catch {
      out.attention.push({ id: "failed_outbox", ok: false, section: "outbox", search: "" });
    }
  }

  if (may(actor, "health:view")) {
    try {
      const s = await getProductStatus();
      out.attention.push({ id: "products_down", ok: true, section: "health", search: "", count: s.components.filter((c) => c.state !== "operational").length });
    } catch {
      out.attention.push({ id: "products_down", ok: false, section: "health", search: "" });
    }
  }

  const trend = (id: TrendId, section: string, rows: Record<string, unknown>[] | null): Trend => {
    if (!rows) return { id, ok: false, section, search: "" };
    const a = windowCounts(rows, 7, now);
    const b = windowCounts(rows, 30, now);
    return { id, ok: true, section, search: "", days7: a.current, before7: a.before, days30: b.current, before30: b.before };
  };
  if (may(actor, "leads:view")) out.trends.push(trend("leads", "leads", leads));
  if (may(actor, "privacy_requests:view")) out.trends.push(trend("privacy", "privacy", privacy));

  if (actor.type === "staff" && may(actor, "leads:view")) {
    const search = `?assignee=${actor.id}`;
    out.mine = leads
      ? { ok: true, section: "leads", search, count: leads.filter((r) => r.assignedStaffId === actor.id && r.status !== "resolved" && r.status !== "closed").length }
      : { ok: false, section: "leads", search };
  }

  if (may(actor, "audit:view")) {
    try {
      const rows = (await latest(adminAudit)).filter((r) => r.action !== "overview:view").slice(0, 10);
      out.recent = { ok: true, rows: rows.map((r) => ({ id: Number(r.id), ts: String(r.ts), action: String(r.action), result: String(r.result ?? "") })) };
    } catch {
      out.recent = { ok: false };
    }
  }
  return out;
}
