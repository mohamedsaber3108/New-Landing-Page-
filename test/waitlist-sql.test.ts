// LM-NF-10 round 2 on a real SQLite (node:sqlite + drizzle sqlite-proxy, no mocks):
// the partial unique index from migration 0009 keeps one waitlist row per normalised
// email + product, even for parallel sign-ups, and every caller gets the same 201 answer.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";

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
  async (queries) => {
    state.sqlite.exec("BEGIN");
    try {
      const out = queries.map((q) => exec(q.sql, q.params, q.method));
      state.sqlite.exec("COMMIT");
      return out;
    } catch (e) {
      state.sqlite.exec("ROLLBACK");
      throw e;
    }
  },
  { schema },
);
vi.mock("@/db", () => ({ getDb: () => db }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import { POST } from "@/app/api/v1/leads/route";
import { resetRateLimits } from "@/lib/api/rate-limit";

type Json = { data?: { reference: string; status: string } };
const count = (q: string) => (state.sqlite.prepare(q).get() as { n: number }).n;
let ip = 0;
const post = (body: unknown) => {
  ip += 1;
  return POST(
    new Request("https://x.test/api/v1/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": `9.9.${Math.floor(ip / 250)}.${ip % 250}` },
      body: JSON.stringify(body),
    }),
  );
};
const valid = { kind: "waitlist", email: "Person@Example.org", product: "kids", locale: "en" };

function migrate(dir: string) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) state.sqlite.exec(stmt);
  }
}

beforeEach(() => {
  state.sqlite = new DatabaseSync(":memory:");
  migrate(path.resolve(__dirname, "../drizzle"));
  resetRateLimits();
});

describe("waitlist unique index (migration 0009)", () => {
  it("5 parallel sign-ups leave 1 row, and all 5 get the same 201 received answer", async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => post(valid)));
    expect(responses.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
    const bodies = (await Promise.all(responses.map((r) => r.json()))) as Json[];
    expect(new Set(bodies.map((b) => b.data?.status))).toEqual(new Set(["received"]));
    expect(new Set(bodies.map((b) => b.data?.reference)).size).toBe(1);
    expect(count("SELECT COUNT(*) AS n FROM enquiries WHERE kind = 'waitlist'")).toBe(1);
    // The losers' batches rolled back whole: one outbox event, no extra consent rows.
    expect(count("SELECT COUNT(*) AS n FROM outbox_events")).toBe(1);
  });

  it("the email is normalised: a different case and spaces is the same row", async () => {
    await post(valid);
    const again = await post({ ...valid, email: "  person@EXAMPLE.org " });
    expect(again.status).toBe(201);
    expect(count("SELECT COUNT(*) AS n FROM enquiries WHERE kind = 'waitlist'")).toBe(1);
  });

  it("another product is another row", async () => {
    await post(valid);
    await post({ ...valid, product: "career" });
    expect(count("SELECT COUNT(*) AS n FROM enquiries WHERE kind = 'waitlist'")).toBe(2);
  });

  it("the index covers waitlist rows only", () => {
    const ins = state.sqlite.prepare("INSERT INTO enquiries (reference, name, email, kind, product, locale, message) VALUES (?, 'A', 'a@x.test', 'general', 'kids', 'en', 'm')");
    ins.run("USAM-AAAAA1");
    ins.run("USAM-AAAAA2");
    expect(count("SELECT COUNT(*) AS n FROM enquiries WHERE kind = 'general'")).toBe(2);
  });

  it("the down migration removes only the index", () => {
    state.sqlite.exec(readFileSync(path.resolve(__dirname, "../drizzle/down/0009_waitlist_unique.down.sql"), "utf8"));
    expect(count("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'enquiries_waitlist_email_product_uq'")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'enquiries_reference_uq'")).toBe(1);
  });
});
