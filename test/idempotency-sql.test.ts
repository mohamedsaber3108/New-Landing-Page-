// Stale-key takeover on a real SQLite (node:sqlite + drizzle sqlite-proxy, no mocks).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";
import { reserveIdempotencyKey, type Db } from "@/lib/api/idempotency";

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
