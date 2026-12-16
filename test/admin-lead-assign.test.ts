// ADM-06 (migration 0010): assign a lead to a staff member. Audited write like the
// status change: the entry (target, before, after) comes first; no entry, no change;
// a lost race is a 409 with a failed entry; only an active staff id is accepted.
// Also: the assignee picker list and the ?assignee= filter on the list and export.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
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

import * as assignRoute from "@/app/api/v1/admin/leads/assign/route";
import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import * as leadsLib from "@/lib/api/leads";
import { parseAssigneeParam } from "@/lib/api/leads";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { staffName } from "@/components/admin/admin-leads";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.94.0.${++ip % 250}`, "Content-Type": "application/json" });
const patch = (body: unknown) =>
  assignRoute.PATCH(new Request("https://x.test/api/v1/admin/leads/assign", { method: "PATCH", headers: headers(), body: JSON.stringify(body) }));
const list = (query: string) => leadsRoute.GET(new Request(`https://x.test/api/v1/admin/leads${query}`, { headers: headers() }));
const lead = () => store.tables.enquiries[0] as { assignedStaffId: number | null };
const audit = () => store.tables.admin_audit as { action: string; result: string; targetId: string; beforeJson: string; afterJson: string }[];
const assignRows = () => audit().filter((a) => a.action === "leads:assign");

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = {
    ...store.tables,
    admin_audit: [],
    staff_users: [
      { id: 1, email: "a@example.test", displayName: "Amal", role: "admin", disabledAt: null },
      { id: 2, email: "b@example.test", displayName: "Badr", role: "lead_inbox_agent", disabledAt: null },
      { id: 3, email: "c@example.test", displayName: "Camil", role: "lead_inbox_agent", disabledAt: "2026-12-01 10:00:00" },
    ],
    enquiries: [
      { id: 1, reference: "USAM-AB12CD", status: "received", kind: "general", name: "N", email: "n@example.org", message: "m", createdAt: "2026-11-30 10:00:00", assignedStaffId: null },
      { id: 2, reference: "USAM-EF34GH", status: "received", kind: "general", name: "O", email: "o@example.org", message: "m", createdAt: "2026-11-30 11:00:00", assignedStaffId: 2 },
    ],
  };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("PATCH /api/v1/admin/leads/assign", () => {
  it("assigns, writes one audit entry with before and after, and can unassign again", async () => {
    const res = await patch({ reference: "USAM-AB12CD", assigneeId: 1 });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(lead().assignedStaffId).toBe(1);
    expect(assignRows()).toHaveLength(1);
    expect(assignRows()[0]).toMatchObject({ result: "success", targetId: "USAM-AB12CD" });
    expect(assignRows()[0].beforeJson).toContain("null");
    expect(assignRows()[0].afterJson).toContain("1");

    const back = await patch({ reference: "USAM-AB12CD", assigneeId: null });
    expect(back.status).toBe(200);
    expect(lead().assignedStaffId).toBeNull();
    expect(assignRows()).toHaveLength(2);
  });

  it("refuses a disabled or unknown staff id (422), nothing changed, no entry", async () => {
    expect((await patch({ reference: "USAM-AB12CD", assigneeId: 3 })).status).toBe(422);
    expect((await patch({ reference: "USAM-AB12CD", assigneeId: 99 })).status).toBe(422);
    expect(lead().assignedStaffId).toBeNull();
    expect(assignRows()).toHaveLength(0);
  });

  it("bad input 422, unknown lead 404, bad JSON 400", async () => {
    expect((await patch({ reference: "USAM-AB12CD", assigneeId: "1" })).status).toBe(422);
    expect((await patch({ reference: "USAM-AB12CD", assigneeId: 0 })).status).toBe(422);
    expect((await patch({ reference: "USAM-ZZ99ZZ", assigneeId: 1 })).status).toBe(404);
    const bad = await assignRoute.PATCH(new Request("https://x.test/api/v1/admin/leads/assign", { method: "PATCH", headers: headers(), body: "{" }));
    expect(bad.status).toBe(400);
    expect(assignRows()).toHaveLength(0);
  });

  it("same assignee: no change, no write entry", async () => {
    const res = await patch({ reference: "USAM-EF34GH", assigneeId: 2 });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: { changed: boolean } }).data.changed).toBe(false);
    expect(assignRows()).toHaveLength(0);
  });

  it("no audit key: refused before acting, assignee unchanged", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect((await patch({ reference: "USAM-AB12CD", assigneeId: 1 })).status).toBe(503);
    expect(lead().assignedStaffId).toBeNull();
  });

  it("lost race: 409 and a failed entry", async () => {
    const spy = vi.spyOn(leadsLib, "updateLeadAssignee").mockResolvedValueOnce({ ok: true, changed: false });
    const res = await patch({ reference: "USAM-AB12CD", assigneeId: 1 });
    spy.mockRestore();
    expect(res.status).toBe(409);
    expect(assignRows().map((a) => a.result)).toEqual(["success", "failed"]);
  });

  it("the conditional update only applies when the assignee is still the read one", async () => {
    expect(await leadsLib.updateLeadAssignee("USAM-EF34GH", null, 1)).toEqual({ ok: true, changed: false });
    expect(await leadsLib.updateLeadAssignee("USAM-EF34GH", 1, null)).toEqual({ ok: true, changed: false });
    expect(await leadsLib.updateLeadAssignee("USAM-EF34GH", 2, 1)).toEqual({ ok: true, changed: true });
  });

  it("no credentials: 401 and nothing changed", async () => {
    const res = await assignRoute.PATCH(new Request("https://x.test/api/v1/admin/leads/assign", { method: "PATCH", headers: { "X-Real-IP": "10.94.9.1" }, body: JSON.stringify({ reference: "USAM-AB12CD", assigneeId: 1 }) }));
    expect(res.status).toBe(401);
    expect(lead().assignedStaffId).toBeNull();
  });
});

describe("GET /api/v1/admin/leads/assign (picker)", () => {
  it("lists active staff with id and display name only", async () => {
    const res = await assignRoute.GET(new Request("https://x.test/api/v1/admin/leads/assign", { headers: headers() }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { staff: Array<Record<string, unknown>> } };
    expect(body.data.staff.map((s) => s.id)).toEqual([1, 2]);
    expect(Object.keys(body.data.staff[0]).sort()).toEqual(["displayName", "id"]);
  });
});

describe("?assignee= filter on the list", () => {
  it("none = unassigned, an id = that person, a bad value = 422", async () => {
    const refs = async (q: string) => ((await (await list(q)).json()) as { data: { leads: { reference: string }[] } }).data.leads.map((l) => l.reference);
    expect(await refs("?assignee=none")).toEqual(["USAM-AB12CD"]);
    expect(await refs("?assignee=2")).toEqual(["USAM-EF34GH"]);
    expect((await refs("")).length).toBe(2);
    expect((await list("?assignee=abc")).status).toBe(422);
    expect((await list("?assignee=0")).status).toBe(422);
  });

  it("the list returns assignedStaffId", async () => {
    const body = (await (await list("")).json()) as { data: { leads: Array<Record<string, unknown>> } };
    expect(body.data.leads.find((l) => l.reference === "USAM-EF34GH")?.assignedStaffId).toBe(2);
  });

  it("parseAssigneeParam", () => {
    expect(parseAssigneeParam(null)).toBeNull();
    expect(parseAssigneeParam("")).toBeNull();
    expect(parseAssigneeParam("none")).toBe("none");
    expect(parseAssigneeParam("12")).toBe(12);
    expect(parseAssigneeParam("-1")).toBeUndefined();
    expect(parseAssigneeParam("1e3")).toBeUndefined();
  });
});

describe("screen helper and migration", () => {
  it("staffName shows the name, Nobody for null, #id for someone no longer active", () => {
    const staff = [{ id: 1, displayName: "Amal" }];
    expect(staffName(1, staff, "Nobody")).toBe("Amal");
    expect(staffName(null, staff, "Nobody")).toBe("Nobody");
    expect(staffName(7, staff, "Nobody")).toBe("#7");
  });

  it("migration 0010 adds the nullable column and its index; the down file removes both", () => {
    const up = readFileSync(path.resolve(__dirname, "../drizzle/0010_lead_assignee.sql"), "utf8");
    expect(up).toContain("ALTER TABLE `enquiries` ADD `assigned_staff_id` integer;");
    expect(up).toContain("CREATE INDEX `enquiries_assigned_staff_idx`");
    const down = readFileSync(path.resolve(__dirname, "../drizzle/down/0010_lead_assignee.down.sql"), "utf8");
    expect(down).toContain("DROP INDEX IF EXISTS `enquiries_assigned_staff_idx`");
    expect(down).toContain("DROP COLUMN `assigned_staff_id`");
  });
});
