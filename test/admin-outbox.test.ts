// O19-L12 Notification outbox screen, read part: validated filter, only the
// shown fields (no payload), never-empty last page, no-store, copy for every
// status and event type, agent refused.
import { beforeEach, describe, expect, it, vi } from "vitest";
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

import * as outboxRoute from "@/app/api/v1/admin/outbox/route";
import { OUTBOX_STATUSES } from "@/db/schema";
import { STAFF_OUTBOX_LIST_FIELDS } from "@/lib/api/admin-outbox";
import { adminCopy } from "@/lib/admin/copy";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { roleHas } from "@/lib/api/staff-permissions";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "o".repeat(48); // test-only value
let ip = 0;
const get = (q: string) =>
  outboxRoute.GET(new Request(`https://x.test/api/v1/admin/outbox${q}`, { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.94.0.${++ip}` } }));

const ev = (id: number, status: string, extra: Record<string, unknown> = {}) => ({
  id, eventId: `evt_${id}`, eventType: "lead.created", schemaVersion: 1, aggregateRef: `USAM-00000${id}`,
  payload: JSON.stringify({ reference: `USAM-00000${id}`, secret: "payload-only" }), status, attempts: status === "pending" ? 0 : 3,
  lastError: status === "failed" || status === "dead_letter" ? "delivery responded 500" : null,
  nextAttemptAt: "2026-12-03 10:00:00", createdAt: "2026-12-03 09:00:00", deliveredAt: status === "delivered" ? "2026-12-03 09:01:00" : null, ...extra,
});

type Body = { data: { events: Record<string, unknown>[] }; meta: { nextCursor?: string } };

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], outbox_events: [ev(3, "failed"), ev(2, "delivered"), ev(1, "dead_letter")] };
});

describe("admin outbox list (O19-L12)", () => {
  it("filters by status on real rows and is never cached", async () => {
    const r = await get("?status=failed");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const body = (await r.json()) as Body;
    expect(body.data.events.map((e) => e.id)).toEqual([3]);
    expect(body.data.events[0].lastError).toBe("delivery responded 500");
  });

  it("returns only the shown fields: no payload, no event id", async () => {
    const body = (await (await get("")).json()) as Body;
    expect(Object.keys(body.data.events[0]).sort()).toEqual([...STAFF_OUTBOX_LIST_FIELDS].sort());
    expect(JSON.stringify(body)).not.toContain("payload-only");
    expect(JSON.stringify(body)).not.toContain("evt_");
  });

  it("an unknown status, a bad cursor or a bad limit is a 422", async () => {
    for (const q of ["?status=lost", "?beforeId=5abc", "?beforeId=-1", "?limit=0", "?limit=500", "?limit=2x"]) expect((await get(q)).status, q).toBe(422);
  });

  it("the older-page cursor keeps the filter, and the last page is never empty", async () => {
    store.tables.outbox_events = [ev(9, "failed"), ev(8, "delivered"), ev(7, "failed"), ev(6, "failed"), ev(5, "pending"), ev(4, "failed")];
    const p1 = (await (await get("?status=failed&limit=2")).json()) as Body;
    expect(p1.data.events.map((e) => e.id)).toEqual([9, 7]);
    expect(p1.meta.nextCursor).toBe("7");
    const p2 = (await (await get(`?status=failed&limit=2&beforeId=${p1.meta.nextCursor}`)).json()) as Body;
    expect(p2.data.events.map((e) => e.id)).toEqual([6, 4]);
    expect(p2.meta.nextCursor).toBeUndefined();
  });

  it("only Super Admin and Admin may read it", () => {
    expect(roleHas("super_admin", "outbox:view")).toBe(true);
    expect(roleHas("admin", "outbox:view")).toBe(true);
    expect(roleHas("lead_inbox_agent", "outbox:view")).toBe(false);
  });

  it("copy has a label for every status and both event types, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const o = adminCopy[locale].outbox;
      expect(Object.keys(o.statuses)).toEqual([...OUTBOX_STATUSES]);
      expect(Object.keys(o.types).sort()).toEqual(["lead.created", "privacy_request.created"]);
    }
    for (const v of [...Object.values(adminCopy.ar.outbox.statuses), ...Object.values(adminCopy.ar.outbox.types), adminCopy.ar.outbox.heading]) expect(v).toMatch(/[\u0600-\u06ff]/);
  });

  it("says whether a delivery channel is set, as yes/no only (never the channel)", async () => {
    delete ENV.USAM_LEAD_NOTIFY_WEBHOOK;
    delete ENV.USAM_LEAD_NOTIFY_EMAIL;
    expect(((await (await get("")).json()) as { data: { channelConfigured: boolean } }).data.channelConfigured).toBe(false);
    // Same rule as the worker: an http webhook or an e-mail address alone sends nothing.
    for (const [k, v] of [["USAM_LEAD_NOTIFY_WEBHOOK", "http://hooks.example.test/x"], ["USAM_LEAD_NOTIFY_EMAIL", "ops@example.test"]] as const) {
      ENV[k] = v;
      try {
        expect(((await (await get("")).json()) as { data: { channelConfigured: boolean } }).data.channelConfigured, k).toBe(false);
      } finally {
        delete ENV[k];
      }
    }
    ENV.USAM_LEAD_NOTIFY_WEBHOOK = "https://hooks.example.test/secret-path";
    try {
      const text = await (await get("")).text();
      expect(JSON.parse(text).data.channelConfigured).toBe(true);
      expect(text).not.toContain("hooks.example.test");
      expect(text).not.toContain("secret-path");
    } finally {
      delete ENV.USAM_LEAD_NOTIFY_WEBHOOK;
    }
  });

  it("channelState says webhook, invalid_webhook or none, and never the URL", async () => {
    const state = async () => {
      const text = await (await get("")).text();
      expect(text).not.toContain("hooks.example.test");
      expect(text).not.toContain("secret-path");
      return (JSON.parse(text) as { data: { channelState: string; channelConfigured: boolean } }).data;
    };
    delete ENV.USAM_LEAD_NOTIFY_WEBHOOK;
    delete ENV.USAM_LEAD_NOTIFY_EMAIL;
    expect(await state()).toMatchObject({ channelState: "none", channelConfigured: false });
    ENV.USAM_LEAD_NOTIFY_WEBHOOK = "http://hooks.example.test/secret-path";
    try {
      expect(await state()).toMatchObject({ channelState: "invalid_webhook", channelConfigured: false });
      ENV.USAM_LEAD_NOTIFY_WEBHOOK = "https://hooks.example.test/secret-path";
      expect(await state()).toMatchObject({ channelState: "webhook", channelConfigured: true });
    } finally {
      delete ENV.USAM_LEAD_NOTIFY_WEBHOOK;
    }
  });

  it("the http-webhook note says http is ignored and https is needed, in both languages, with no URL", () => {
    const en = adminCopy.en.outbox;
    const ar = adminCopy.ar.outbox;
    expect(en.noChannelHttp).toContain("http");
    expect(en.noChannelHttp).toContain("https");
    expect(en.noChannelHttp).toContain("ignored");
    expect(en.noChannelHttp).not.toBe(en.noChannel);
    expect(ar.noChannelHttp).toMatch(/[\u0600-\u06ff]/);
    expect(ar.noChannelHttp).toContain("https");
    expect(ar.noChannelHttp).not.toBe(ar.noChannel);
    for (const v of [en.noChannelHttp, ar.noChannelHttp]) expect(v).not.toMatch(/:\/\//);
  });
});
