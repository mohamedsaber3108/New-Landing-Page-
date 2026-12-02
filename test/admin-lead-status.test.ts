// LND-ADM-03 (O19-L09): change the status of a lead. Audited write: the entry
// (target, before, after) comes first; no entry, no change; a lost race is a
// 409 with a failed entry; unknown values are refused.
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

import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import * as leadsLib from "@/lib/api/leads";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const patch = (body: unknown) =>
  leadsRoute.PATCH(new Request("https://x.test/api/v1/admin/leads", {
    method: "PATCH",
    headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.93.0.${++ip}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
const lead = () => store.tables.enquiries[0] as { status: string };
const audit = () => store.tables.admin_audit as { action: string; result: string; targetId: string; beforeJson: string; afterJson: string }[];

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], enquiries: [{ id: 1, reference: "USAM-AB12CD", status: "received", kind: "general", name: "N", email: "n@example.org", message: "m", createdAt: "2026-11-30 10:00:00" }] };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("PATCH /api/v1/admin/leads (status change)", () => {
  it("changes the status and writes one audit entry with before and after", async () => {
    const res = await patch({ reference: "USAM-AB12CD", status: "triaged" });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(lead().status).toBe("triaged");
    const rows = audit().filter((a) => a.action === "leads:update-status");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", targetId: "USAM-AB12CD" });
    expect(rows[0].beforeJson).toContain("received");
    expect(rows[0].afterJson).toContain("triaged");
  });

  it("no audit key: refused before acting, status unchanged", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    const res = await patch({ reference: "USAM-AB12CD", status: "closed" });
    expect(res.status).toBe(503);
    expect(lead().status).toBe("received");
  });

  it("unknown status 422, unknown lead 404, bad JSON 400, nothing changed", async () => {
    expect((await patch({ reference: "USAM-AB12CD", status: "done" })).status).toBe(422);
    expect((await patch({ reference: "USAM-ZZ99ZZ", status: "triaged" })).status).toBe(404);
    const bad = await leadsRoute.PATCH(new Request("https://x.test/api/v1/admin/leads", { method: "PATCH", headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.93.1.${++ip}` }, body: "{" }));
    expect(bad.status).toBe(400);
    expect(lead().status).toBe("received");
    expect(audit().filter((a) => a.action === "leads:update-status")).toHaveLength(0);
  });

  it("same status: no change, no write entry", async () => {
    const res = await patch({ reference: "USAM-AB12CD", status: "received" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: { changed: boolean } }).data.changed).toBe(false);
    expect(audit().filter((a) => a.action === "leads:update-status")).toHaveLength(0);
  });

  it("lost race (status moved on after the read): 409 and a failed entry", async () => {
    const spy = vi.spyOn(leadsLib, "updateLeadStatus").mockResolvedValueOnce({ ok: true, changed: false });
    const res = await patch({ reference: "USAM-AB12CD", status: "closed" });
    spy.mockRestore();
    expect(res.status).toBe(409);
    const rows = audit().filter((a) => a.action === "leads:update-status").map((a) => a.result);
    expect(rows).toEqual(["success", "failed"]);
  });

  it("the conditional update itself only applies when the status is still the read one", async () => {
    const r = await leadsLib.updateLeadStatus("USAM-AB12CD", "triaged", "closed");
    expect(r).toEqual({ ok: true, changed: false });
    expect(lead().status).toBe("received");
  });

  it("no credentials: 401 and nothing changed", async () => {
    const res = await leadsRoute.PATCH(new Request("https://x.test/api/v1/admin/leads", { method: "PATCH", headers: { "X-Real-IP": `10.93.2.${++ip}` }, body: JSON.stringify({ reference: "USAM-AB12CD", status: "closed" }) }));
    expect(res.status).toBe(401);
    expect(lead().status).toBe("received");
  });
});
