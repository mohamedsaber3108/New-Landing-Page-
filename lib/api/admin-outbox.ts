// Staff Outbox view (O19-L12, LND-ADM-05), read part. Lists notification
// events newest first so staff can see what failed and why. Only the fields
// the screen shows: no payload (it may hold references a screen does not need)
// and last_error is already safe text (lib/api/outbox-worker.ts never stores a
// raw fetch error, which could carry the webhook URL).
import { and, desc, eq, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { OUTBOX_STATUSES, outboxEvents } from "@/db/schema";
import type { ApiErrorCode } from "./envelope";
import type { Db } from "./idempotency";
import { resolveChannel } from "./outbox-worker";

export const STAFF_OUTBOX_LIST_FIELDS = [
  "id", "eventType", "aggregateRef", "status", "attempts", "lastError", "nextAttemptAt", "createdAt", "deliveredAt",
] as const;

export function isOutboxStatus(s: string): boolean {
  return (OUTBOX_STATUSES as readonly string[]).includes(s);
}

export async function listOutboxForStaff(opts: { status?: string | null; limit: number; beforeId?: number | null }): Promise<
  | { ok: true; events: Array<Record<string, unknown>> }
  | { ok: false; error: { code: ApiErrorCode; message: string } }
> {
  const limit = Math.min(Math.max(opts.limit, 1), 201);
  try {
    const db = getDb() as unknown as Db;
    const base = db
      .select({
        id: outboxEvents.id,
        eventType: outboxEvents.eventType,
        aggregateRef: outboxEvents.aggregateRef,
        status: outboxEvents.status,
        attempts: outboxEvents.attempts,
        lastError: outboxEvents.lastError,
        nextAttemptAt: outboxEvents.nextAttemptAt,
        createdAt: outboxEvents.createdAt,
        deliveredAt: outboxEvents.deliveredAt,
      })
      .from(outboxEvents);
    const conditions = [];
    if (opts.status) conditions.push(eq(outboxEvents.status, opts.status));
    if (opts.beforeId != null) conditions.push(lt(outboxEvents.id, opts.beforeId));
    const rows = await (conditions.length ? base.where(and(...conditions)) : base).orderBy(desc(outboxEvents.id)).limit(limit);
    return { ok: true, events: rows };
  } catch {
    return { ok: false, error: { code: "dependency_unavailable", message: "Outbox store is unavailable. Apply the latest migration to D1." } };
  }
}

// ---- R13b: retry one event that gave up -------------------------------------

/** Statuses a staff retry may restart. Pending, delivering and delivered are left alone. */
export const RETRYABLE_OUTBOX_STATUSES: readonly string[] = ["dead_letter", "failed"];

/** Status and attempts of one event by id; null when there is no such event. */
export async function readOutboxEvent(id: number): Promise<
  | { ok: true; event: { id: number; status: string; attempts: number; eventType: string } | null }
  | { ok: false; error: { code: ApiErrorCode; message: string } }
> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ id: outboxEvents.id, status: outboxEvents.status, attempts: outboxEvents.attempts, eventType: outboxEvents.eventType })
      .from(outboxEvents)
      .where(eq(outboxEvents.id, id))
      .limit(1)) as Array<{ id: number; status: string; attempts: number; eventType: string }>;
    return { ok: true, event: rows[0] ?? null };
  } catch {
    return { ok: false, error: { code: "dependency_unavailable", message: "Outbox store is unavailable. Apply the latest migration to D1." } };
  }
}

/**
 * Put one event back in the queue: pending, attempts 0, due now. Only applies
 * when the status is still `from` (no double retry when two staff click at
 * once). The last error stays until the next attempt replaces it. The event is
 * then sent by the normal worker (processOutboxBatch), never from here.
 */
export async function requeueOutboxEvent(id: number, from: string): Promise<
  | { ok: true; changed: boolean }
  | { ok: false; error: { code: ApiErrorCode; message: string } }
> {
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .update(outboxEvents)
      .set({ status: "pending", attempts: 0, nextAttemptAt: new Date().toISOString() })
      .where(and(eq(outboxEvents.id, id), eq(outboxEvents.status, from)))
      .returning({ id: outboxEvents.id })) as Array<{ id: number }>;
    return { ok: true, changed: rows.length === 1 };
  } catch {
    return { ok: false, error: { code: "dependency_unavailable", message: "Outbox store is unavailable. Apply the latest migration to D1." } };
  }
}

/**
 * True only when messages are really sent: the same rule as processOutboxBatch
 * (an https webhook). An http webhook or an e-mail address alone sends nothing
 * today, so events stay pending (stored, never lost) and the screen says so.
 */
export function notifyChannelConfigured(): boolean {
  return resolveChannel().kind === "webhook";
}

export type ChannelState = "webhook" | "invalid_webhook" | "none";

/** Why a channel is or is not usable. A fixed word only, never the URL. */
export function notifyChannelState(): ChannelState {
  const c = resolveChannel();
  if (c.kind === "webhook") return "webhook";
  return c.kind === "none" && c.invalidWebhook ? "invalid_webhook" : "none";
}
