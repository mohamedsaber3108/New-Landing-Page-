// Stale-key takeover on a real SQLite (node:sqlite + drizzle sqlite-proxy, no mocks).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";
import { reserveIdempotencyKey, STALE_PROCESSING_MS, type Db } from "@/lib/api/idempotency";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };

const state: { sqlite: DatabaseSyncType } = { sqlite: new DatabaseSync(":memory:") };
function exec(sqlText: string, params: unknown[], method: string) {
  const st = state.sqlite.prepare(sqlText);
  if (method === "run") {
    st.run(...(params as never[]));
    return { rows: [] as unknown[] };
  }
  const rows = st.all(...(params as never[])).map((r) => Object.values(r as object));
  return { rows: method === "get" ? (rows[0] ?? []) : rows };
}
const db = drizzle(
  async (sqlText, params, method) => exec(sqlText, params, method),
  async (queries) => queries.map((q) => exec(q.sql, q.params, q.method)),
  { schema },
) as unknown as Db;

function migrate(dir: string) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) state.sqlite.exec(stmt);
  }
}

const TTL = 24 * 60 * 60 * 1000;
const scope = "POST /api/v1/leads";
const reserve = (requestHash = "h1", key = "k1") => reserveIdempotencyKey(db, { key, scope, actor: "anonymous", requestHash });
const setExpiry = (ms: number, key = "k1") =>
  state.sqlite.prepare("UPDATE idempotency_keys SET expires_at = ? WHERE key = ?").run(new Date(ms).toISOString(), key);
// A reservation made 120 s ago (expires_at = reserved + 24 h).
const makeStuck = () => setExpiry(Date.now() + TTL - 120_000);
const rows = () => (state.sqlite.prepare("SELECT COUNT(*) AS n FROM idempotency_keys").get() as { n: number }).n;

beforeEach(() => {
  state.sqlite = new DatabaseSync(":memory:");
  migrate(path.resolve(__dirname, "../drizzle"));
});

describe("idempotency: stale reservations", () => {
  it("a fresh processing key still answers in_flight", async () => {
    expect((await reserve()).outcome).toBe("proceed");
    const again = await reserve();
    expect(again).toEqual({ outcome: "conflict", reason: "in_flight" });
  });

  it("a processing key older than the window is taken over once, then it is fresh again", async () => {
    await reserve();
    makeStuck();
    const taken = await reserve();
    expect(taken.outcome).toBe("proceed");
    expect(await reserve()).toEqual({ outcome: "conflict", reason: "in_flight" });
    if (taken.outcome === "proceed") await taken.complete(201, '{"data":{"reference":"USAM-AB12CD"}}');
    const replay = await reserve();
    expect(replay.outcome).toBe("replay");
    expect(rows()).toBe(1);
  });

  it("a stuck key is taken over even when the new body differs", async () => {
    await reserve("hA");
    makeStuck();
    expect((await reserve("hB")).outcome).toBe("proceed");
  });

  it("a completed key still replays", async () => {
    const first = await reserve();
    if (first.outcome === "proceed") await first.complete(201, "{}");
    const again = await reserve();
    expect(again).toEqual({ outcome: "replay", responseStatus: 201, responseBody: "{}" });
  });

  it("a completed key past expiresAt does not replay, it is taken over", async () => {
    const first = await reserve();
    if (first.outcome === "proceed") await first.complete(201, "{}");
    setExpiry(Date.now() - 1000);
    expect((await reserve()).outcome).toBe("proceed");
  });

  it("a processing key past expiresAt is taken over", async () => {
    await reserve();
    setExpiry(Date.now() - 1000);
    expect((await reserve()).outcome).toBe("proceed");
  });

  it("two takeovers at once give one winner", async () => {
    await reserve();
    makeStuck();
    const results = await Promise.all([reserve(), reserve()]);
    expect(results.filter((r) => r.outcome === "proceed")).toHaveLength(1);
    expect(results.filter((r) => r.outcome === "conflict")).toHaveLength(1);
    expect(rows()).toBe(1);
  });

  it("five takeovers at once give one winner", async () => {
    await reserve();
    makeStuck();
    const results = await Promise.all(Array.from({ length: 5 }, () => reserve()));
    expect(results.filter((r) => r.outcome === "proceed")).toHaveLength(1);
  });

  it("a slow original that finishes after a takeover cannot overwrite the taker's row", async () => {
    const original = await reserve("h1");
    makeStuck();
    const taker = await reserve("h2");
    expect(taker.outcome).toBe("proceed");
    if (original.outcome === "proceed") await original.complete(201, '{"data":{"reference":"USAM-OLD111"}}');
    // The taker is still in flight: nothing replays the original's answer.
    expect(await reserve("h2")).toEqual({ outcome: "conflict", reason: "in_flight" });
    if (taker.outcome === "proceed") await taker.complete(201, '{"data":{"reference":"USAM-NEW222"}}');
    const replay = await reserve("h2");
    expect(replay.outcome).toBe("replay");
    if (replay.outcome === "replay") expect(replay.responseBody).toContain("USAM-NEW222");
  });
});

// Note: the sqlite-proxy driver here runs each statement synchronously, so the "at once"
// tests prove the SQL guard (compare-and-swap on status + expiresAt), not real D1 timing.

const statusOf = (key = "k1") =>
  state.sqlite.prepare("SELECT status, request_hash AS h, response_body AS b FROM idempotency_keys WHERE key = ?").get(key) as
    | { status: string; h: string; b: string | null }
    | undefined;
const ageReservation = (ms: number) => setExpiry(Date.now() + TTL - ms);

describe("idempotency: review lows (R89)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("the stale window is 60 s: a write running 59 s is still in flight, one past 60 s is taken over", async () => {
    expect(STALE_PROCESSING_MS).toBe(60_000);
    await reserve();
    ageReservation(STALE_PROCESSING_MS - 1000);
    expect(await reserve()).toEqual({ outcome: "conflict", reason: "in_flight" });
    ageReservation(STALE_PROCESSING_MS + 1000);
    expect((await reserve()).outcome).toBe("proceed");
  });

  it("a slow original with the SAME body that finishes after a takeover cannot overwrite the taker", async () => {
    const original = await reserve("h1");
    ageReservation(120_000);
    // A real takeover happens > 60 s later, so the taker's expiresAt differs from the original's.
    const realNow = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(realNow + 120_000);
    const taker = await reserve("h1");
    expect(taker.outcome).toBe("proceed");
    if (original.outcome === "proceed") await original.complete(201, '{"data":{"reference":"USAM-OLD111"}}');
    expect(statusOf()).toMatchObject({ status: "processing", b: null });
    expect(await reserve("h1")).toEqual({ outcome: "conflict", reason: "in_flight" });
    if (taker.outcome === "proceed") await taker.complete(201, '{"data":{"reference":"USAM-NEW222"}}');
    const replay = await reserve("h1");
    expect(replay.outcome).toBe("replay");
    if (replay.outcome === "replay") expect(replay.responseBody).toContain("USAM-NEW222");
  });

  // Wrap the db so the first N update() calls throw, to exercise complete()'s retry.
  const failingUpdates = (n: number) => {
    let left = n;
    let calls = 0;
    const wrapped = new Proxy(db as object, {
      get(target, prop, receiver) {
        if (prop === "update") {
          return (...args: unknown[]) => {
            calls++;
            if (left > 0) {
              left--;
              throw new Error("d1 unavailable");
            }
            return (target as { update: (...a: unknown[]) => unknown }).update(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as unknown as Db;
    return { wrapped, calls: () => calls };
  };

  it("complete() retries once when the first write throws, and the response is stored", async () => {
    const { wrapped, calls } = failingUpdates(1);
    const r = await reserveIdempotencyKey(wrapped, { key: "k1", scope, actor: "anonymous", requestHash: "h1" });
    if (r.outcome !== "proceed") throw new Error("expected proceed");
    await r.complete(201, "{}");
    expect(calls()).toBe(2);
    expect(statusOf()?.status).toBe("completed");
  });

  it("complete() rejects after the second failure and leaves the row processing", async () => {
    const { wrapped, calls } = failingUpdates(2);
    const r = await reserveIdempotencyKey(wrapped, { key: "k1", scope, actor: "anonymous", requestHash: "h1" });
    if (r.outcome !== "proceed") throw new Error("expected proceed");
    await expect(r.complete(201, "{}")).rejects.toThrow("d1 unavailable");
    expect(calls()).toBe(2);
    expect(statusOf()?.status).toBe("processing");
  });

  it("complete() that updates 0 rows does not throw and logs nothing (no personal data)", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const original = await reserve("h1");
    ageReservation(120_000);
    await reserve("h2");
    if (original.outcome !== "proceed") throw new Error("expected proceed");
    await expect(original.complete(201, '{"data":{"email":"a@b.test"}}')).resolves.toBeUndefined();
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });

  it("an unreadable expiresAt stays stuck: never taken over, never replayed", async () => {
    const first = await reserve();
    state.sqlite.prepare("UPDATE idempotency_keys SET expires_at = ? WHERE key = ?").run("not-a-date", "k1");
    expect(await reserve()).toEqual({ outcome: "conflict", reason: "in_flight" });
    expect(await reserve("other")).toEqual({ outcome: "conflict", reason: "body_mismatch" });
    expect(statusOf()).toMatchObject({ status: "processing", h: "h1" });
    // Even a completed-looking row with a bad date is not treated as fresh for a different body.
    if (first.outcome === "proceed") await first.complete(201, "{}");
    expect(rows()).toBe(1);
  });
});
