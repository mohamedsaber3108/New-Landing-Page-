// R13b: staff put one outbox event that gave up back in the queue. Audited write:
// the entry comes first; no entry, no change; only dead_letter or failed events;
// a lost race is a 409 with a failed entry. The batch run now writes its own
// required entry too (outbox:retry is an audited write).
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStore } from "./fake-db";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  count: () => ({ kind: "count" }),
  ne: (col: unknown, value: unknown) => ({ kind: "ne", col, value }),
  lt: (col: unknown, value: unknown) => ({ kind: "lt", col, value }),
  lte: (col: unknown, value: unknown) => ({ kind: "lte", col, value }),
  gte: (col: unknown, value: unknown) => ({ kind: "gte", col, value }),
  isNull: (col: unknown) => ({ kind: "isNull", col }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as retryRoute from "@/app/api/v1/admin/outbox/retry/route";
import * as processRoute from "@/app/api/v1/admin/outbox/process/route";
import * as outboxLib from "@/lib/api/admin-outbox";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.97.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" });
const retry = (body: unknown) => retryRoute.POST(new Request("https://x.test/api/v1/admin/outbox/retry", { method: "POST", headers: headers(), body: JSON.stringify(body) }));
const ev = (id: number) => (store.tables.outbox_events as Array<{ id: number; status: string; attempts: number; nextAttemptAt: string; lastError: string | null }>).find((e) => e.id === id)!;
const audit = () => store.tables.admin_audit as { action: string; result: string; targetType: string | null; targetId: string | null; beforeJson: string; afterJson: string }[];
const retries = () => audit().filter((a) => a.action === "outbox:retry" && a.targetType === "outbox_event");
const event = (id: number, status: string, attempts: number) => ({
  id, eventId: `evt-${id}`, eventType: "lead.created", schemaVersion: 1, aggregateRef: "USAM-AB12CD", payload: "{}",
  status, attempts, lastError: "Webhook answered 500.", nextAttemptAt: "2026-12-01T00:00:00.000Z", createdAt: "2026-12-01 00:00:00", deliveredAt: null,
});

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], outbox_events: [event(1, "dead_letter", 5), event(2, "failed", 2), event(3, "delivered", 1), event(4, "pending", 0)] };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("POST /api/v1/admin/outbox/retry", () => {
  it("re-queues a dead-letter event: pending, attempts 0, due now; one entry with before and after", async () => {
    const t0 = Date.now();
    const res = await retry({ id: 1 });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(ev(1)).toMatchObject({ status: "pending", attempts: 0, lastError: "Webhook answered 500." });
    expect(Date.parse(ev(1).nextAttemptAt)).toBeGreaterThanOrEqual(t0 - 1000);
    expect(retries()).toHaveLength(1);
    expect(retries()[0]).toMatchObject({ result: "success", targetId: "1" });
    expect(JSON.parse(retries()[0].beforeJson)).toEqual({ status: "dead_letter", attempts: 5 });
    expect(JSON.parse(retries()[0].afterJson)).toEqual({ status: "pending", attempts: 0 });
  });

  it("a failed event can be retried too", async () => {
    expect((await retry({ id: 2 })).status).toBe(200);
    expect(ev(2).status).toBe("pending");
  });

  it("delivered or pending events are refused (409), nothing changed, no entry", async () => {
    expect((await retry({ id: 3 })).status).toBe(409);
    expect((await retry({ id: 4 })).status).toBe(409);
    expect(ev(3).status).toBe("delivered");
    expect(retries()).toHaveLength(0);
  });

  it("unknown id 404, bad input 422, bad JSON 400, no credentials 401", async () => {
    expect((await retry({ id: 99 })).status).toBe(404);
    expect((await retry({ id: "1" })).status).toBe(422);
    expect((await retry({})).status).toBe(422);
    const bad = await retryRoute.POST(new Request("https://x.test/api/v1/admin/outbox/retry", { method: "POST", headers: headers(), body: "{" }));
    expect(bad.status).toBe(400);
    const anon = await retryRoute.POST(new Request("https://x.test/api/v1/admin/outbox/retry", { method: "POST", headers: { "X-Real-IP": "10.97.9.9" }, body: JSON.stringify({ id: 1 }) }));
    expect(anon.status).toBe(401);
    expect(ev(1).status).toBe("dead_letter");
  });

  it("no audit key: refused before acting", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect((await retry({ id: 1 })).status).toBe(503);
    expect(ev(1).status).toBe("dead_letter");
  });

  it("lost race: 409 and a failed entry", async () => {
    const spy = vi.spyOn(outboxLib, "requeueOutboxEvent").mockResolvedValueOnce({ ok: true, changed: false });
    const res = await retry({ id: 1 });
    spy.mockRestore();
    expect(res.status).toBe(409);
    expect(retries().map((r) => r.result)).toEqual(["success", "failed"]);
  });

  it("the re-queue itself only applies when the status is still the read one", async () => {
    expect(await outboxLib.requeueOutboxEvent(1, "failed")).toEqual({ ok: true, changed: false });
    expect(ev(1).status).toBe("dead_letter");
  });
});

describe("POST /api/v1/admin/outbox/process keeps its audit entry", () => {
  it("writes one required outbox:retry entry for the batch run", async () => {
    const res = await processRoute.POST(new Request("https://x.test/api/v1/admin/outbox/process", { method: "POST", headers: headers() }));
    expect(res.status).toBe(200);
    const rows = audit().filter((a) => a.action === "outbox:retry");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", targetType: "outbox" });
  });

  it("no audit key: the batch run is refused", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    const res = await processRoute.POST(new Request("https://x.test/api/v1/admin/outbox/process", { method: "POST", headers: headers() }));
    expect(res.status).toBe(503);
  });
});
