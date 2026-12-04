// O19-L11 Policies screen, read part: route role checks, copy in both
// languages with matching keys, nav entry, no write controls.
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

import * as policiesRoute from "@/app/api/v1/admin/policies/route";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";
import { readFileSync } from "node:fs";
import { adminCopy } from "@/lib/admin/copy";
import { POLICY_TYPES } from "@/lib/legal/policies";
import { ROUTE_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";

const read = (p: string) => readFileSync(p, "utf8");
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;

describe("admin policies screen (O19-L11)", () => {
  it("GET needs policies:view: Super Admin and Admin yes, Lead Inbox Agent no", () => {
    expect(ROUTE_PERMISSIONS["GET /api/v1/admin/policies"]).toBe("policies:view");
    expect(roleHas("super_admin", "policies:view")).toBe(true);
    expect(roleHas("admin", "policies:view")).toBe(true);
    expect(roleHas("lead_inbox_agent", "policies:view")).toBe(false);
  });

  it("EN and AR policies copy have the same keys", () => {
    const keys = (o: object) => Object.keys(o).sort();
    const en = adminCopy.en.policies;
    const ar = adminCopy.ar.policies;
    expect(keys(ar)).toEqual(keys(en));
    expect(keys(ar.types)).toEqual(keys(en.types));
    expect(keys(ar.approvals)).toEqual(keys(en.approvals));
    expect(keys(ar.languages)).toEqual(keys(en.languages));
  });

  it("copy has a label for every policy type and approval, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const p = adminCopy[locale].policies;
      expect(Object.keys(p.types).sort()).toEqual([...POLICY_TYPES].sort());
      expect(Object.keys(p.approvals).sort()).toEqual(["draft", "in_review", "published", "retired"]);
      expect(p.count(1)).toBeTruthy();
      expect(p.count(3)).toBeTruthy();
    }
    const a = adminCopy.ar.policies;
    for (const v of [a.tab, a.heading, a.intro, a.readOnly, a.notPublished, ...Object.values(a.types), ...Object.values(a.approvals)]) {
      expect(v).toMatch(/[\u0600-\u06ff]/);
    }
  });

  it("the Policies tab and screen are shown only with policies:view", () => {
    const src = read("components/admin/admin-app.tsx");
    expect(src).toContain("adminNavGroups(user.permissions)"); // tab list gated per permission in lib/admin/copy.ts (test/admin-layout.test.ts)
    expect(src).toContain('section === "policies" && user.permissions.includes("policies:view")');
    expect(src).toContain("<AdminPolicies");
    expect(src).toContain("t.policies.tab");
  });

  it("the list file itself only reads (publish lives in admin-policy-publish.tsx)", () => {
    const src = read("components/admin/admin-policies.tsx");
    expect(src).toContain("/api/v1/admin/policies");
    expect(src).not.toMatch(/method:\s*"(POST|PUT|PATCH|DELETE)"/);
    expect(src).not.toMatch(/type="submit"|<input|<textarea/);
  });

  it("an unpublished row is not styled as denied (no red bar)", () => {
    const src = read("components/admin/admin-policies.tsx");
    expect(src).not.toContain("result-denied");
    expect(src).not.toContain('"denied"');
  });
});

// Real route: 401 / 403 / 200 with no-store. Sessions are seeded straight
// into the fake store (cookie value is hashed as in staff-session.ts).
const COOKIE = "s".repeat(40);
let ipn = 0;
const call = (q = "", cookie?: string) =>
  policiesRoute.GET(new Request(`https://x.test/api/v1/admin/policies${q}`, {
    headers: { "X-Real-IP": `10.96.0.${++ipn}`, ...(cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {}) },
  }));

async function seedSession(role: string) {
  const now = new Date();
  store.tables.staff_users = [{
    id: 1, email: `${role}@example.test`, displayName: role, role, passwordHash: "x", createdAt: now.toISOString(),
    disabledAt: null, failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0,
    mfaEnabledAt: now.toISOString(), // MFA is on, so admin passes the MFA gate
  }];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: now.toISOString(), lastSeenAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 3_600_000).toISOString(), ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: null,
  }];
}

describe("admin policies route (O19-L11 follow-up)", () => {
  beforeEach(() => {
    resetRateLimits();
    ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
    ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
    store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [], policy_publications: [] };
  });

  it("no session is 401", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("", COOKIE)).status).toBe(401); // cookie with no stored session
  });

  it("Lead Inbox Agent (no policies:view) is 403", async () => {
    await seedSession("lead_inbox_agent");
    expect((await call("", COOKIE)).status).toBe(403);
  });

  it("Admin gets 200 with no-store on list, history and preview", async () => {
    await seedSession("admin");
    for (const q of ["", "?type=terms", "?type=terms&preview=1&locale=ar"]) {
      const r = await call(q, COOKIE);
      expect(r.status, q).toBe(200);
      expect(r.headers.get("cache-control"), q).toBe("no-store");
    }
  });
});
