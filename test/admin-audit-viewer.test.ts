// O19-L13 audit log viewer: change summary, labels for every action and
// actor in both languages, result filter and paging on the existing route.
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

import * as auditRoute from "@/app/api/v1/admin/audit/route";
import { AUTH_ACTIONS, CLI_ACTIONS, AUDIT_RESULTS } from "@/lib/api/audit";
import { PERMISSIONS } from "@/lib/api/staff-permissions";
import { adminCopy } from "@/lib/admin/copy";
import { auditRowsForDisplay, changeText, type AuditRow } from "@/components/admin/admin-audit";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "a".repeat(48); // test-only value
let ip = 0;
const get = (q: string) => auditRoute.GET(new Request(`https://x.test/api/v1/admin/audit${q}`, { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.95.0.${++ip}` } }));

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  const row = (id: number, result: string) => ({ id, ts: `2026-11-30T1${id % 10}:00:00.000Z`, actorType: "staff", actorId: 2, role: "admin", action: "leads:update-status", targetType: "lead", targetId: `USAM-0000${id}`, beforeJson: "{\"status\":\"received\"}", afterJson: "{\"status\":\"triaged\"}", result, ipHash: null, requestId: `r${id}`, prevHash: `p${id}`, hash: `h${id}` });
  // High ids: rows this request appends (fake store ids 1, 2, ...) never collide with the seed.
  store.tables = { ...store.tables, admin_audit: [row(101, "success"), row(102, "failed"), row(103, "success"), row(104, "denied"), row(105, "success")] };
});

describe("audit viewer (O19-L13)", () => {
  it("summarises before and after in one line", () => {
    expect(changeText("{\"status\":\"received\"}", "{\"status\":\"triaged\"}")).toBe("status: received -> triaged");
    expect(changeText(null, "{\"version\":\"v2\"}")).toBe("version: v2");
    expect(changeText("{\"a\":1}", null)).toBe("a: 1 -> (none)");
    expect(changeText("not json", null)).toBe("");
  });

  it("shows a lost race as one failed try, not a success beside it (PR 34 L3)", () => {
    const base = { ts: "2026-11-30T10:00:00.000Z", actorType: "staff", actorId: 2, role: "admin", action: "leads:update-status", targetType: "lead", targetId: "USAM-1", beforeJson: null, afterJson: null } as const;
    const rows: AuditRow[] = [
      { ...base, id: 3, result: "failed", requestId: "r1" },
      { ...base, id: 2, result: "success", requestId: "r1" },
      { ...base, id: 1, result: "success", requestId: "r1" },
      { ...base, id: 4, result: "success", requestId: "r2" },
      { ...base, id: 5, result: "denied", requestId: null },
    ];
    expect(auditRowsForDisplay(rows).map((r) => r.id)).toEqual([3, 4, 5]);
  });

  it("has a label for every action, actor and result in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const c = adminCopy[locale];
      for (const a of [...AUTH_ACTIONS, ...CLI_ACTIONS]) expect(c.audit.actions[a], `${locale} ${a}`).toBeTruthy();
      for (const p of PERMISSIONS) expect(c.permissions[p], `${locale} ${p}`).toBeTruthy();
      expect(Object.keys(c.audit.results)).toEqual([...AUDIT_RESULTS]);
      expect(Object.keys(c.audit.actors).sort()).toEqual(["anonymous", "break_glass", "server_cli", "staff"]);
    }
  });

  it("the route filters by result and pages newest first with a cursor", async () => {
    // Overview-style reads are added by this very request; filter on success rows only.
    const p1 = (await (await get("?result=success&limit=2")).json()) as { data: { entries: { id: number; result: string }[] }; meta: { nextCursor?: string } };
    expect(p1.data.entries.every((e) => e.result === "success")).toBe(true);
    expect(p1.data.entries).toHaveLength(2);
    expect(p1.meta.nextCursor).toBeTruthy();
    const p2 = (await (await get(`?result=success&limit=2&cursor=${p1.meta.nextCursor}`)).json()) as { data: { entries: { id: number; result: string }[] } };
    expect(p2.data.entries.every((e) => e.result === "success")).toBe(true);
    const ids = [...p1.data.entries, ...p2.data.entries].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("a bad date is refused, never shown as an empty log", async () => {
    expect((await get("?from=30-11-2026")).status).toBe(422);
  });
});
