// O19-L15 System health screen, read part: real counts, no links or secrets,
// no-store, who may read it, copy for every outbox status in both languages.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStore } from "./fake-db";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  count: () => ({ kind: "count" }),
  ne: (col: unknown, value: unknown) => ({ kind: "ne", col, value }),
  lt: (col: unknown, value: unknown) => ({ kind: "lt", col, value }),
  lte: (col: unknown, value: unknown) => ({ kind: "lte", col, value }),
  gte: (col: unknown, value: unknown) => ({ kind: "gte", col, value }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as healthRoute from "@/app/api/v1/admin/health/route";
import { OUTBOX_STATUSES, outboxEvents } from "@/db/schema";
import { adminCopy } from "@/lib/admin/copy";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { resetProductStatusCache } from "@/lib/status/product-status";
import { roleHas } from "@/lib/api/staff-permissions";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "h".repeat(48); // test-only value
let ip = 0;
const get = () => healthRoute.GET(new Request("https://x.test/api/v1/admin/health", { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.95.0.${++ip}` } }));
const ev = (id: number, status: string) => ({ id, status, payload: "payload-only" });

type Data = {
  status: { overall: string; monitoringEnabled: boolean; components: { state: string }[] };
  database: boolean;
  outbox: Record<string, number>;
  channelState: string;
};

beforeEach(() => {
  resetRateLimits();
  resetProductStatusCache();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("ok", { status: 200 })));
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  delete ENV.USAM_LEAD_NOTIFY_WEBHOOK;
  delete ENV.USAM_LEAD_NOTIFY_EMAIL;
  store.tables = { ...store.tables, admin_audit: [], outbox_events: [ev(1, "failed"), ev(2, "failed"), ev(3, "delivered"), ev(4, "pending")] };
  // FakeStore has no run(); this test-local hook is the working ping.
  (store as unknown as { run: () => Promise<unknown[]> }).run = async () => [];
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("admin system health (O19-L15)", () => {
  it("reports the live product checks and real outbox counts, never cached", async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const data = ((await r.json()) as { data: Data }).data;
    expect(data.status.overall).toBe("operational");
    expect(data.status.monitoringEnabled).toBe(true);
    expect(data.status.components).toHaveLength(6);
    expect(data.status.components.every((c) => c.state === "operational")).toBe(true);
    expect(data.database).toBe(true);
    expect(data.outbox).toEqual({ pending: 1, delivering: 0, delivered: 1, failed: 2, dead_letter: 0 });
    expect(data.channelState).toBe("none");
  });

  it("when the database throws: 200, database false, every count null, nothing leaked", async () => {
    (store as unknown as { run: () => Promise<unknown> }).run = async () => {
      throw new Error("D1 down secret-detail");
    };
    const realSelect = store.select.bind(store);
    vi.spyOn(store, "select").mockImplementation(((cols?: Record<string, unknown>) => {
      const q = realSelect(cols);
      return {
        from(table: unknown) {
          if (table === outboxEvents) throw new Error("D1 down secret-detail");
          return q.from(table);
        },
      };
    }) as unknown as typeof store.select);
    const r = await get();
    expect(r.status).toBe(200);
    const text = await r.text();
    const data = JSON.parse(text).data as Data & { outbox: Record<string, number | null> };
    expect(data.database).toBe(false);
    expect(Object.keys(data.outbox)).toEqual([...OUTBOX_STATUSES]);
    for (const st of OUTBOX_STATUSES) expect(data.outbox[st]).toBeNull();
    expect(text).not.toContain("secret-detail");
    expect(text).not.toContain("D1 down");
  });

  it("leaves out product links, payloads and the webhook URL", async () => {
    ENV.USAM_LEAD_NOTIFY_WEBHOOK = "https://hooks.example.test/secret-path";
    try {
      const text = await (await get()).text();
      expect(JSON.parse(text).data.channelState).toBe("webhook");
      for (const bad of ["destination", "payload-only", "hooks.example.test", "secret-path", "://"]) expect(text).not.toContain(bad);
    } finally {
      delete ENV.USAM_LEAD_NOTIFY_WEBHOOK;
    }
  });

  it("only Super Admin and Admin may read it", () => {
    expect(roleHas("super_admin", "health:view")).toBe(true);
    expect(roleHas("admin", "health:view")).toBe(true);
    expect(roleHas("lead_inbox_agent", "health:view")).toBe(false);
  });

  it("copy covers every outbox status, the status states and channels, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const c = adminCopy[locale];
      expect(Object.keys(c.outbox.statuses)).toEqual([...OUTBOX_STATUSES]);
      expect(c.health.states.operational).toBeTruthy();
      expect(c.health.states.trouble).toBeTruthy();
      expect(Object.keys(c.health.channels).sort()).toEqual(["invalid_webhook", "none", "webhook"]);
    }
    for (const v of [adminCopy.ar.health.heading, adminCopy.ar.health.tab, adminCopy.ar.health.states.operational, adminCopy.ar.health.states.trouble]) expect(v).toMatch(/[\u0600-\u06ff]/);
  });
});
