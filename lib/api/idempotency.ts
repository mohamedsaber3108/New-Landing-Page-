// Idempotency handling for v1 write endpoints (handoff section 13).
//
// Contract:
//   - A reused key with the SAME normalized body replays the stored response.
//   - A reused key with a DIFFERENT body returns 409 conflict.
//   - Two concurrent requests with the same key: exactly one performs the side
//     effect; the other observes the in-flight / completed record and does not
//     repeat it.
//   - A reservation stuck as "processing" for longer than STALE_PROCESSING_MS, or
//     any row past its expiresAt, is taken over by the next request with that key.
//     An expired completed row never replays.
//
// The concurrency guard is the composite primary key (scope, actor, key) on the
// `idempotency_keys` table. The first INSERT wins; a racing INSERT fails the
// unique constraint, and that loser then reads the winner's record instead of
// running the business logic again.
//
// Takeover is a compare-and-swap: one UPDATE that matches the row only while its
// status and expiresAt are still the values we read. The first takeover changes
// expiresAt, so a racing second takeover matches zero rows and loses. No
// check-then-act gap, no migration: the table has no reserved-at column, so the
// reserve time is expiresAt minus KEY_TTL_MS (every row is written with now + TTL).

import { and, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { idempotencyKeys } from "@/db/schema";
import * as schema from "@/db/schema";

export type Db = DrizzleD1Database<typeof schema>;

// 24h. The reserve time of a row is read back as expiresAt - KEY_TTL_MS (no reserved-at column),
// so changing this value misjudges the age of rows written under the old value for one TTL.
const KEY_TTL_MS = 24 * 60 * 60 * 1000;
// A lead write is one D1 batch (well under a second). 60 s is far above the slowest real
// write, and short enough that a visitor whose first try died can retry with the same key.
// shortcut: if the original request is still running after 60 s, or saved its lead but could
// not record complete() even after one retry, a takeover can write a second lead. Raise the
// window if lead writes ever get that slow. (Waitlist rows are safe: unique index 0009.)
export const STALE_PROCESSING_MS = 60 * 1000;

/** SHA-256 hex of a string, using the Workers-available WebCrypto. */
export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Stable hash of a JSON body: key order does not matter. */
export async function hashBody(body: unknown): Promise<string> {
  return sha256Hex(stableStringify(body));
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`);
  return `{${entries.join(",")}}`;
}

export type ReservationReplay = {
  outcome: "replay";
  responseStatus: number;
  responseBody: string;
};
export type ReservationConflict = {
  outcome: "conflict";
  reason: "body_mismatch" | "in_flight";
};
export type ReservationProceed = {
  outcome: "proceed";
  /** Call after the side effect to persist the response for future replays. */
  complete: (responseStatus: number, responseBody: string) => Promise<void>;
};

export type Reservation = ReservationReplay | ReservationConflict | ReservationProceed;

function expiry(nowMs: number): string {
  return new Date(nowMs + KEY_TTL_MS).toISOString();
}

type StoredRow = typeof idempotencyKeys.$inferSelect;

/** True when the row may be taken over: past expiry (any status) or stuck "processing". */
function isReusable(row: Pick<StoredRow, "status" | "expiresAt">, nowMs: number): boolean {
  const expiresMs = Date.parse(row.expiresAt);
  if (Number.isNaN(expiresMs)) return false; // unreadable date: keep the old behaviour
  if (expiresMs <= nowMs) return true;
  return row.status === "processing" && nowMs - (expiresMs - KEY_TTL_MS) > STALE_PROCESSING_MS;
}

/**
 * Reserve an idempotency key. Returns:
 *   - proceed  : caller is the first (or took over a stale/expired row); run the side
 *                effect then call complete()
 *   - replay   : identical request already completed; return the stored response
 *   - conflict : same key, different body (body_mismatch) or still in flight
 */
export async function reserveIdempotencyKey(
  db: Db,
  params: { key: string; scope: string; actor: string; requestHash: string },
): Promise<Reservation> {
  const { key, scope, actor, requestHash } = params;
  const nowMs = Date.now();

  // The reservation this request owns is identified by the expiresAt it wrote. complete()
  // only finishes THAT reservation: if a slow request finishes after a takeover, its write
  // matches zero rows and cannot overwrite the taker's row (PR 88 review, finding 1).
  const myExpiresAt = expiry(nowMs);
  const completer = (): ReservationProceed => ({
    outcome: "proceed",
    complete: async (responseStatus: number, responseBody: string) => {
      const write = () =>
        db
          .update(idempotencyKeys)
          .set({ status: "completed", responseStatus, responseBody })
          .where(
            and(
              eq(idempotencyKeys.scope, scope),
              eq(idempotencyKeys.actor, actor),
              eq(idempotencyKeys.key, key),
              eq(idempotencyKeys.status, "processing"),
              eq(idempotencyKeys.requestHash, requestHash),
              eq(idempotencyKeys.expiresAt, myExpiresAt),
            ),
          );
      // One retry: a reservation left as "processing" after a saved write could be taken over
      // after STALE_PROCESSING_MS and write a second time (PR 88 review, finding 2).
      try {
        await write();
      } catch {
        await write();
      }
    },
  });

  const readRow = async (): Promise<StoredRow | undefined> => {
    const existing = await db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.scope, scope),
          eq(idempotencyKeys.actor, actor),
          eq(idempotencyKeys.key, key),
        ),
      )
      .limit(1);
    return existing[0];
  };

  const classify = (row: StoredRow | undefined): Reservation => {
    if (!row) {
      // Extremely unlikely race (row deleted between insert and select). Treat as
      // in-flight conflict so the client retries rather than double-submitting.
      return { outcome: "conflict", reason: "in_flight" };
    }
    if (row.requestHash !== requestHash) {
      return { outcome: "conflict", reason: "body_mismatch" };
    }
    if (row.status === "completed" && row.responseStatus != null && row.responseBody != null) {
      return { outcome: "replay", responseStatus: row.responseStatus, responseBody: row.responseBody };
    }
    // Same body, but the first request has not finished writing its response yet.
    return { outcome: "conflict", reason: "in_flight" };
  };

  // Attempt to claim the key. onConflictDoNothing means a racing/duplicate
  // insert affects zero rows, which we detect by reading back the row.
  const inserted = await db
    .insert(idempotencyKeys)
    .values({
      key,
      scope,
      actor,
      requestHash,
      status: "processing",
      expiresAt: myExpiresAt,
    })
    .onConflictDoNothing()
    .returning({ key: idempotencyKeys.key });

  if (inserted.length > 0) return completer();

  // Someone else already claimed the key — read their record.
  const row = await readRow();

  if (row && isReusable(row, nowMs)) {
    // Compare-and-swap takeover: matches only while status and expiresAt are still what we
    // read, so of several racing takeovers exactly one updates a row.
    const taken = await db
      .update(idempotencyKeys)
      .set({
        requestHash,
        status: "processing",
        responseStatus: null,
        responseBody: null,
        expiresAt: myExpiresAt,
      })
      .where(
        and(
          eq(idempotencyKeys.scope, scope),
          eq(idempotencyKeys.actor, actor),
          eq(idempotencyKeys.key, key),
          eq(idempotencyKeys.status, row.status),
          eq(idempotencyKeys.expiresAt, row.expiresAt),
        ),
      )
      .returning({ key: idempotencyKeys.key });
    if (taken.length > 0) return completer();
    // Lost the race: judge the winner's fresh row (in flight, or already replayable).
    return classify(await readRow());
  }

  return classify(row);
}
