// O19-L14a Staff list, read part: real route tests (401, 403, 200 no-store,
// no secret fields), permission, copy keys, tab gating, no write controls.
import { beforeEach, describe, expect, it, vi } from "vitest";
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

import * as staffRoute from "@/app/api/v1/admin/staff/route";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";
import { STAFF_LIST_FIELDS } from "@/lib/api/admin-staff";
import { readFileSync } from "node:fs";
import { adminCopy } from "@/lib/admin/copy";
import { ROUTE_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";

const read = (p: string) => readFileSync(p, "utf8");
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const COOKIE = "s".repeat(40);
const HASH = "pbkdf2-sha256$1$SECRETSALT$SECRETHASHVALUE";
const MFA_SECRET = "v1:SECRETIV:SECRETCIPHER";
let ipn = 0;
const call = (cookie?: string) =>
  staffRoute.GET(new Request("https://x.test/api/v1/admin/staff", {
    headers: { "X-Real-IP": `10.97.0.${++ipn}`, ...(cookie ? { cookie: SESSION_COOKIE + "=" + cookie } : {}) },
  }));

async function seedSession(role: string) {
  const now = new Date();
  const base = { passwordHash: HASH, failedCount: 0, mfaLastStep: 0, mfaSecretEnc: MFA_SECRET };
  store.tables.staff_users = [
    { ...base, id: 1, email: `${role}@example.test`, displayName: role, role, createdAt: now.toISOString(), disabledAt: null, lockedUntil: null, mfaEnabledAt: now.toISOString() },
    { ...base, id: 2, email: "gone@example.test", displayName: "Gone", role: "admin", createdAt: now.toISOString(), disabledAt: now.toISOString(), lockedUntil: new Date(now.getTime() + 600_000).toISOString(), mfaEnabledAt: null },
  ];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: now.toISOString(), lastSeenAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 3_600_000).toISOString(), ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: null,
  }];
}

describe("admin staff list (O19-L14a)", () => {
  beforeEach(() => {
    resetRateLimits();
    ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
    ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
    store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [] };
  });

  it("only Super Admin has staff:view", () => {
    expect(ROUTE_PERMISSIONS["GET /api/v1/admin/staff"]).toBe("staff:view");
    expect(roleHas("super_admin", "staff:view")).toBe(true);
    expect(roleHas("admin", "staff:view")).toBe(false);
    expect(roleHas("lead_inbox_agent", "staff:view")).toBe(false);
  });

  it("no session is 401", async () => {
    expect((await call()).status).toBe(401);
    expect((await call(COOKIE)).status).toBe(401);
  });

  it("Admin and Lead Inbox Agent are 403 with no staff data", async () => {
    for (const role of ["admin", "lead_inbox_agent"]) {
      await seedSession(role);
      const r = await call(COOKIE);
      expect(r.status, role).toBe(403);
      expect(await r.text()).not.toContain("gone@example.test");
    }
  });

  it("Super Admin gets 200, no-store, only the listed fields, no secrets", async () => {
    await seedSession("super_admin");
    const r = await call(COOKIE);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const text = await r.text();
    for (const secret of ["SECRETHASH", "SECRETSALT", "SECRETCIPHER", "passwordHash", "mfaSecretEnc", await sha256Hex(COOKIE)]) {
      expect(text).not.toContain(secret);
    }
    const { data } = JSON.parse(text) as { data: { count: number; staff: Array<Record<string, unknown>> } };
    expect(data.count).toBe(2);
    for (const row of data.staff) expect(Object.keys(row).sort()).toEqual([...STAFF_LIST_FIELDS].sort());
    expect(data.staff[0]).toMatchObject({ mfaEnabled: true, status: "active", lockedUntil: null });
    expect(data.staff[0].lastSignInAt).toBeTruthy();
    expect(data.staff[1]).toMatchObject({ mfaEnabled: false, status: "disabled", lastSignInAt: null });
    expect(data.staff[1].lockedUntil).toBeTruthy();
  });

  it("the read is audited", async () => {
    await seedSession("super_admin");
    await call(COOKIE);
    expect(store.tables.admin_audit.some((a) => a.action === "staff:view" && a.result === "success")).toBe(true);
  });
});

describe("admin staff screen (O19-L14a)", () => {
  it("EN and AR staff copy have the same keys and Arabic text", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(adminCopy.ar.staff)).toEqual(keys(adminCopy.en.staff));
    const a = adminCopy.ar.staff;
    for (const v of [a.tab, a.heading, a.intro, a.readOnly, a.mfaOn, a.disabled, a.never]) expect(v).toMatch(/[\u0600-\u06ff]/);
    expect(adminCopy.en.staff.count(1)).toBeTruthy();
    expect(adminCopy.ar.staff.count(3)).toBeTruthy();
  });

  it("the Staff tab and screen are shown only with staff:view", () => {
    const src = read("components/admin/admin-app.tsx");
    expect(src).toContain('user.permissions.includes("staff:view") && (');
    expect(src).toContain('section === "staff" && user.permissions.includes("staff:view")');
    expect(src).toContain("<AdminStaff");
  });

  it("the screen only reads: no write call, no inputs", () => {
    const src = read("components/admin/admin-staff.tsx");
    expect(src).toContain("/api/v1/admin/staff");
    expect(src).not.toMatch(/method:\s*"(POST|PUT|PATCH|DELETE)"/);
    expect(src).not.toMatch(/type="submit"|<input|<textarea|<select/);
  });
});
