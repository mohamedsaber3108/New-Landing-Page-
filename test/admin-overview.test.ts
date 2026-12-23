// LND-ADM-07: Admin Overview counts on real data, per-role cards, failure
// never shown as 0, counts only (no personal data), audited read.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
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

import * as overviewRoute from "@/app/api/v1/admin/overview/route";
import { readOverview, visibleCards } from "@/lib/api/admin-overview";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "o".repeat(48); // test-only value
const before = ENV.USAM_ADMIN_TOKEN;
let ip = 0;

const row = (id: number, extra: Record<string, unknown>) => ({ id, ...extra });

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = {
    enquiries: [row(1, { status: "received", email: "secret.one@example.org" }), row(2, { status: "received" }), row(3, { status: "triaged" }), row(4, { status: "closed" })],
    privacy_requests: [row(1, { status: "received" }), row(2, { status: "in_review" }), row(3, { status: "completed" }), row(4, { status: "rejected" }), row(5, { status: "identity_verification" })],
    outbox_events: [row(1, { status: "failed" }), row(2, { status: "dead_letter" }), row(3, { status: "delivered" }), row(4, { status: "pending" })],
    admin_audit: [],
    content_feedback: [row(1, { content_id: "docs:help/faq", rating: 1 }), row(2, { content_id: "docs:help/faq", rating: 1 }), row(3, { content_id: "faq-1", rating: -1 })],
    idempotency_keys: [], consent_events: [], policy_publications: [],
  };
});
afterAll(() => {
  if (before === undefined) delete ENV.USAM_ADMIN_TOKEN;
  else ENV.USAM_ADMIN_TOKEN = before;
  delete ENV.USAM_AUDIT_HMAC_KEY;
});

describe("admin overview (LND-ADM-07)", () => {
  it("counts real rows by the stated definitions", async () => {
    const { cards } = await readOverview({ type: "break_glass" });
    const v = Object.fromEntries(cards.map((c) => [c.id, c.ok ? c.value : "ERR"]));
    expect(v.new_leads).toBe(2);
    expect(v.open_privacy_requests).toBe(3);
    expect(v.helpful_yes).toBe(2);
    expect(v.helpful_no).toBe(1);
    expect(v.failed_outbox).toBe(2);
    expect(v.last_audit).toBeNull();
  });

  it("last audit entry skips the overview reads themselves", async () => {
    store.tables.admin_audit = [
      { id: 1, ts: "2026-11-30T10:00:00.000Z", action: "leads:view" },
      { id: 2, ts: "2026-11-30T11:00:00.000Z", action: "overview:view" },
      { id: 3, ts: "2026-11-30T12:00:00.000Z", action: "overview:view" },
    ];
    const { cards } = await readOverview({ type: "break_glass" });
    expect(cards.find((c) => c.id === "last_audit")).toEqual({ id: "last_audit", ok: true, value: "2026-11-30T10:00:00.000Z" });
  });

  it("last audit entry looks past any run of overview reads (500 here)", async () => {
    const rows: Record<string, unknown>[] = [{ id: 1, ts: "2026-11-29T09:00:00.000Z", action: "consent:view" }];
    for (let i = 2; i <= 500; i++) rows.push({ id: i, ts: "2026-11-30T12:00:00.000Z", action: "overview:view" });
    store.tables.admin_audit = rows;
    const { cards } = await readOverview({ type: "break_glass" });
    expect(cards.find((c) => c.id === "last_audit")).toMatchObject({ ok: true, value: "2026-11-29T09:00:00.000Z" });
  });

  it("each role sees only the cards of its own areas", () => {
    expect(visibleCards({ type: "staff", id: 1, role: "super_admin" })).toEqual(["new_leads", "open_privacy_requests", "failed_outbox", "last_audit", "helpful_yes", "helpful_no"]);
    expect(visibleCards({ type: "staff", id: 2, role: "admin" })).toEqual(["new_leads", "open_privacy_requests", "failed_outbox", "last_audit", "helpful_yes", "helpful_no"]);
    expect(visibleCards({ type: "staff", id: 3, role: "lead_inbox_agent" })).toEqual(["new_leads"]);
    expect(visibleCards({ type: "anonymous" })).toEqual([]);
    expect(visibleCards(null)).toEqual([]);
  });

  it("a card that cannot be read is an error, never 0", async () => {
    const tables = store.tables;
    store.tables = new Proxy(tables, {
      get: (o, k) => {
        if (k === "outbox_events") throw new Error("D1 down");
        return (o as Record<string, unknown>)[k as string];
      },
    }) as typeof store.tables;
    const { cards } = await readOverview({ type: "break_glass" });
    store.tables = tables;
    const outbox = cards.find((c) => c.id === "failed_outbox")!;
    expect(outbox).toEqual({ id: "failed_outbox", ok: false, error: "unavailable" });
    expect(cards.find((c) => c.id === "new_leads")).toMatchObject({ ok: true, value: 2 });
  });

  it("route: token gets counts only, no personal data, no-store, and the read is audited", async () => {
    const res = await overviewRoute.GET(new Request("https://x.test/api/v1/admin/overview", { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.91.0.${++ip}` } }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).not.toContain("secret.one@example.org");
    const json = JSON.parse(text) as { data: { cards: { id: string }[]; asOf: string } };
    expect(json.data.cards.map((c) => c.id)).toEqual(["new_leads", "open_privacy_requests", "failed_outbox", "last_audit", "helpful_yes", "helpful_no"]);
    expect(Number.isNaN(Date.parse(json.data.asOf))).toBe(false);
    const audit = store.tables.admin_audit as { action: string; result: string }[];
    expect(audit.some((a) => a.action === "overview:view" && a.result === "success")).toBe(true);
    const lastAudit = (json.data.cards as unknown as { id: string; value: unknown }[]).find((c) => c.id === "last_audit");
    expect(lastAudit?.value, "the card must not show this very read").toBeNull();
  });

  it("route: no credentials -> 401 and no numbers", async () => {
    const res = await overviewRoute.GET(new Request("https://x.test/api/v1/admin/overview", { headers: { "X-Real-IP": `10.91.1.${++ip}` } }));
    expect(res.status).toBe(401);
    expect(await res.text()).not.toContain("new_leads");
  });
});

describe("overview attention, trends, my work, recent (P5)", () => {
  const NOW = Date.UTC(2026, 11, 23, 12, 0, 0);
  const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
  it("workingDaysBetween skips Friday and Saturday", async () => {
    const { workingDaysBetween } = await import("@/lib/api/admin-attention");
    // Sun 2026-12-20 12:00 to Thu 2026-12-24 12:00 = Mon, Tue, Wed, Thu
    expect(workingDaysBetween(Date.UTC(2026, 11, 20, 12), Date.UTC(2026, 11, 24, 12))).toBe(4);
    // Thu 12-24 12:00 to Sun 12-27 12:00: Fri and Sat skipped, Sun counts
    expect(workingDaysBetween(Date.UTC(2026, 11, 24, 12), Date.UTC(2026, 11, 27, 12))).toBe(1);
    expect(workingDaysBetween(NOW, NOW - 1)).toBe(0);
  });
  it("windowCounts splits the period and the one before it", async () => {
    const { windowCounts } = await import("@/lib/api/admin-attention");
    const rows = [{ createdAt: day(1) }, { createdAt: day(6) }, { createdAt: day(8) }, { createdAt: day(20) }, { createdAt: "bad" }];
    expect(windowCounts(rows, 7, NOW)).toEqual({ current: 2, before: 1 });
    expect(windowCounts(rows, 30, NOW)).toEqual({ current: 4, before: 0 });
  });
  it("counts by the stated definitions and shows each block only to a role that may open it", async () => {
    const { readAttention } = await import("@/lib/api/admin-attention");
    store.tables.enquiries = [
      row(1, { status: "received", assignedStaffId: null, createdAt: day(10) }),
      row(2, { status: "received", assignedStaffId: 7, createdAt: day(0.1) }),
      row(3, { status: "closed", assignedStaffId: 7, createdAt: day(3) }),
      row(4, { status: "triaged", assignedStaffId: 7, createdAt: day(2) }),
    ];
    store.tables.privacy_requests = [row(1, { status: "received", createdAt: day(25) }), row(2, { status: "completed", createdAt: day(40) }), row(3, { status: "in_review", createdAt: day(2) })];
    store.tables.outbox_events = [row(1, { status: "failed" }), row(2, { status: "dead_letter" }), row(3, { status: "delivered" })];
    store.tables.admin_audit = [row(1, { ts: day(2), action: "leads:view", result: "success" }), row(2, { ts: day(1), action: "overview:view", result: "success" })];
    const all = await readAttention({ type: "break_glass" }, NOW);
    const by = Object.fromEntries(all.attention.map((a) => [a.id, a.ok ? a.count : "ERR"]));
    expect(by.unassigned_leads).toBe(1);
    expect(by.waiting_leads).toBe(1);
    expect(by.privacy_deadline).toBe(1);
    expect(by.failed_outbox).toBe(2);
    expect(all.recent && all.recent.ok && all.recent.rows.map((r) => r.action)).toEqual(["leads:view"]);
    expect(all.mine).toBeNull(); // break-glass has no staff id
    const staff = await readAttention({ type: "staff", id: 7, role: "lead_inbox_agent" }, NOW);
    expect(staff.mine).toMatchObject({ ok: true, count: 2, search: "?assignee=7" });
    expect(staff.attention.find((a) => a.id === "failed_outbox")).toBeUndefined();
    expect(staff.recent).toBeNull();
    expect(await readAttention({ type: "anonymous" }, NOW)).toEqual({ attention: [], trends: [], mine: null, recent: null });
  });
  it("an unreadable table is said so, never 0", async () => {
    const { readAttention } = await import("@/lib/api/admin-attention");
    const tables = store.tables;
    store.tables = new Proxy(tables, { get: (o, k) => { if (k === "outbox_events") throw new Error("D1 down"); return (o as Record<string, unknown>)[k as string]; } }) as typeof store.tables;
    const r = await readAttention({ type: "break_glass" }, NOW);
    store.tables = tables;
    expect(r.attention.find((a) => a.id === "failed_outbox")).toMatchObject({ ok: false });
  });
});
