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
  or: (...parts: unknown[]) => ({ kind: "or", parts }),
  exists: (q: unknown) => ({ kind: "exists", q }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray, ...vals: unknown[]) => ({ _sql: strings.join(""), vals, as() { return this; } }),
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
import { ROUTE_PERMISSIONS, STEP_UP_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";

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

// ---- O19-L14b: disable / restore ------------------------------------------
const COOKIE2 = "t".repeat(40);
const iso = () => new Date().toISOString();
const mkUser = (id: number, role: string, disabledAt: string | null = null) => ({
  passwordHash: HASH, failedCount: 0, mfaLastStep: 0, mfaSecretEnc: MFA_SECRET, id,
  email: `u${id}@example.test`, displayName: `U${id}`, role, createdAt: iso(), disabledAt, lockedUntil: null, mfaEnabledAt: iso(),
});
const mkSession = async (cookie: string, userId: number, stepUp: boolean) => ({
  id: await sha256Hex(cookie), userId, createdAt: iso(), lastSeenAt: iso(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: stepUp ? iso() : null,
});
// 1 = signed-in actor, 2 = disabled admin, 3 = active admin (own session), 4 = active super admin.
async function seedTeam(role = "super_admin", stepUp = true) {
  store.tables.staff_users = [mkUser(1, role), mkUser(2, "admin", iso()), mkUser(3, "admin"), mkUser(4, "super_admin")];
  store.tables.staff_sessions = [await mkSession(COOKIE, 1, stepUp), await mkSession(COOKIE2, 3, true)];
}
const userRow = (id: number) => store.tables.staff_users.find((u) => u.id === id)!;
const manageAudit = () => store.tables.admin_audit.filter((a) => a.action === "staff:manage");
const patch = (body: unknown, o: { cookie?: string | null; origin?: string | null; token?: string } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.98.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  if (o.cookie !== null) headers.cookie = `${SESSION_COOKIE}=${o.cookie ?? COOKIE}`;
  if (o.token) headers["x-admin-token"] = o.token;
  return staffRoute.PATCH(new Request("https://x.test/api/v1/admin/staff", { method: "PATCH", headers, body: JSON.stringify(body) }));
};
const errCode = async (r: Response) => ((await r.json()) as { error: { code: string } }).error.code;

describe("admin staff disable and restore (O19-L14b)", () => {
  beforeEach(() => {
    resetRateLimits();
    ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
    ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
    store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [] };
  });

  it("staff:manage is Super Admin only and needs a step-up", () => {
    expect(ROUTE_PERMISSIONS["PATCH /api/v1/admin/staff"]).toBe("staff:manage");
    expect(roleHas("super_admin", "staff:manage")).toBe(true);
    expect(roleHas("admin", "staff:manage")).toBe(false);
    expect(roleHas("lead_inbox_agent", "staff:manage")).toBe(false);
    expect(STEP_UP_PERMISSIONS).toContain("staff:manage");
  });

  it("no session and no token is 401; an unknown cookie is 401", async () => {
    await seedTeam();
    expect((await patch({ id: 3, action: "disable", reason: "x" }, { cookie: null, origin: null })).status).toBe(401);
    expect((await patch({ id: 3, action: "disable", reason: "x" }, { cookie: "z".repeat(40) })).status).toBe(401);
    expect(userRow(3).disabledAt).toBeNull();
  });

  it("Admin is 403 and nothing changes", async () => {
    await seedTeam("admin");
    expect((await patch({ id: 3, action: "disable", reason: "no right" })).status).toBe(403);
    expect(userRow(3).disabledAt).toBeNull();
    expect(manageAudit().some((a) => a.result === "success")).toBe(false);
  });

  it("a cross-origin or origin-less write is refused", async () => {
    await seedTeam();
    expect((await patch({ id: 3, action: "disable", reason: "csrf" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await patch({ id: 3, action: "disable", reason: "csrf" }, { origin: null })).status).toBe(403);
    expect(userRow(3).disabledAt).toBeNull();
  });

  it("without a fresh MFA step-up it is 403 and nothing changes", async () => {
    await seedTeam("super_admin", false);
    expect((await patch({ id: 3, action: "disable", reason: "no code" })).status).toBe(403);
    expect(userRow(3).disabledAt).toBeNull();
  });

  it("disable works, ends that user's sessions, and is audited once", async () => {
    await seedTeam();
    expect((await call(COOKIE2)).status).toBe(403); // admin session is live (role refused, not 401)
    const r = await patch({ id: 3, action: "disable", reason: "left the team" });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { data: Record<string, unknown> }).data).toMatchObject({ id: 3, status: "disabled", changed: true });
    expect(userRow(3).disabledAt).toBeTruthy();
    const s = store.tables.staff_sessions.find((x) => x.userId === 3)!;
    expect(Date.parse(s.expiresAt as string)).toBeLessThanOrEqual(Date.now());
    expect((await call(COOKIE2)).status).toBe(401);
    const rows = manageAudit();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", actorId: 1, role: "super_admin", targetType: "staff_user", targetId: "3", reason: "left the team" });
    expect(JSON.parse(rows[0].beforeJson as string)).toEqual({ status: "active" });
    expect(JSON.parse(rows[0].afterJson as string)).toEqual({ status: "disabled" });
  });

  it("restore works and is audited", async () => {
    await seedTeam();
    const r = await patch({ id: 2, action: "restore", reason: "back from leave" });
    expect(r.status).toBe(200);
    expect(userRow(2).disabledAt).toBeNull();
    expect(manageAudit()[0]).toMatchObject({ result: "success", targetId: "2", reason: "back from leave" });
  });

  it("the reason is trimmed; 5 and 200 characters are accepted and stored", async () => {
    await seedTeam();
    expect((await patch({ id: 3, action: "disable", reason: "  abcde  " })).status).toBe(200);
    expect(manageAudit()[0].reason).toBe("abcde");
    expect((await patch({ id: 3, action: "restore", reason: "r".repeat(200) })).status).toBe(200);
    expect(String(manageAudit()[1].reason)).toHaveLength(200);
  });

  it("the reason is scrubbed of e-mail addresses before it is stored", async () => {
    await seedTeam();
    await patch({ id: 3, action: "disable", reason: "ask a.b@example.org" });
    expect(String(manageAudit()[0].reason)).toContain("[email]");
    expect(String(manageAudit()[0].reason)).not.toContain("example.org");
  });

  it("asking for the state it already has changes nothing and writes no audit row", async () => {
    await seedTeam();
    const r = await patch({ id: 2, action: "disable", reason: "again" });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { data: { changed: boolean } }).data.changed).toBe(false);
    expect(manageAudit()).toHaveLength(0);
  });

  it("you cannot disable yourself (409, no change, no audit row)", async () => {
    await seedTeam();
    const r = await patch({ id: 1, action: "disable", reason: "oops, wrong person" });
    expect(r.status).toBe(409);
    expect(await errCode(r)).toBe("conflict");
    expect(userRow(1).disabledAt).toBeNull();
    expect(manageAudit()).toHaveLength(0);
  });

  it("the last active Super Admin cannot be disabled; with two active one can", async () => {
    await seedTeam();
    userRow(4).disabledAt = iso(); // only user 1 is an active super admin
    const r = await patch({ id: 1, action: "disable", reason: "break glass try" }, { cookie: null, origin: null, token: "p".repeat(48) });
    expect(r.status).toBe(409);
    expect(userRow(1).disabledAt).toBeNull();
    expect(manageAudit()).toHaveLength(0);
    userRow(4).disabledAt = null; // two active again
    expect((await patch({ id: 4, action: "disable", reason: "second one" })).status).toBe(200);
    expect(userRow(4).disabledAt).toBeTruthy();
  });

  it("the guarded write refuses the last active Super Admin and writes nothing at all", async () => {
    await seedTeam();
    userRow(4).disabledAt = iso(); // only user 1 is an active super admin
    const expiresBefore = store.tables.staff_sessions.find((s) => s.userId === 1)!.expiresAt;
    const auditBefore = store.tables.admin_audit.length;
    const r = await patch({ id: 1, action: "disable", reason: "break glass try" }, { cookie: null, origin: null, token: "p".repeat(48) });
    expect(r.status).toBe(409);
    expect(await errCode(r)).toBe("conflict");
    expect(userRow(1).disabledAt).toBeNull();
    expect(store.tables.staff_sessions.find((s) => s.userId === 1)!.expiresAt).toBe(expiresBefore);
    expect(manageAudit()).toHaveLength(0);
    expect(store.tables.admin_audit).toHaveLength(auditBefore);
  });

  it("one of two active Super Admins can be disabled, then the other is refused", async () => {
    await seedTeam();
    expect((await patch({ id: 4, action: "disable", reason: "second one" })).status).toBe(200);
    expect(userRow(4).disabledAt).toBeTruthy();
    expect(manageAudit()).toHaveLength(1);
    const r = await patch({ id: 1, action: "disable", reason: "now the last" }, { cookie: null, origin: null, token: "p".repeat(48) });
    expect(r.status).toBe(409);
    expect(userRow(1).disabledAt).toBeNull();
    expect(manageAudit()).toHaveLength(1);
  });

  it("if the audit row cannot be written in the batch, the change and the sessions roll back (503)", async () => {
    await seedTeam();
    const real = store.insert.bind(store);
    const spy = vi.spyOn(store, "insert").mockImplementation(((table: unknown) => {
      const b = real(table);
      return { ...b, select: () => ({ then: (_res: unknown, rej: (e: unknown) => void) => rej(new Error("write failed")) }) };
    }) as never);
    let status = 0;
    try {
      status = (await patch({ id: 3, action: "disable", reason: "audit down" })).status;
    } finally {
      spy.mockRestore();
    }
    expect(status).toBe(503);
    expect(userRow(3).disabledAt).toBeNull();
    const s = store.tables.staff_sessions.find((x) => x.userId === 3)!;
    expect(Date.parse(String(s.expiresAt))).toBeGreaterThan(Date.now());
    expect(manageAudit().filter((a) => a.result === "success")).toHaveLength(0);
  });

  it("restore also clears the lock and the failed count", async () => {
    await seedTeam();
    Object.assign(userRow(2), { failedCount: 7, lockedUntil: new Date(Date.now() + 600_000).toISOString() });
    const r = await patch({ id: 2, action: "restore", reason: "back from leave" });
    expect(r.status).toBe(200);
    expect(userRow(2)).toMatchObject({ disabledAt: null, failedCount: 0, lockedUntil: null });
    expect(manageAudit()).toHaveLength(1);
  });

  it("the step-up refusal has its own error code; other 403s stay forbidden; the screen matches the code", async () => {
    await seedTeam("super_admin", false);
    const r = await patch({ id: 3, action: "disable", reason: "no code" });
    expect(r.status).toBe(403);
    expect(await errCode(r)).toBe("step_up_required");
    await seedTeam("admin");
    expect(await errCode(await patch({ id: 3, action: "disable", reason: "wrong role" }))).toBe("forbidden");
    const src = read("components/admin/admin-staff.tsx");
    expect(src).toContain("step_up_required");
    expect(src).not.toMatch(/fresh MFA/i);
  });

  it("a missing, blank or bad field is 422; an unknown id is 404; nothing changes", async () => {
    await seedTeam();
    for (const body of [
      { id: 3, action: "disable" },
      { id: 3, action: "disable", reason: "   " },
      { id: 3, action: "disable", reason: "abcd" },
      { id: 3, action: "disable", reason: "  abcd  " },
      { id: 3, action: "disable", reason: "a".repeat(201) },
      { id: 3, action: "restore", reason: "abcd" },
      { id: 3, action: "delete", reason: "x" },
      { id: "3", action: "disable", reason: "x" },
    ]) expect((await patch(body)).status, JSON.stringify(body)).toBe(422);
    expect((await patch({ id: 999, action: "disable", reason: "no such id" })).status).toBe(404);
    expect(userRow(3).disabledAt).toBeNull();
    expect(manageAudit()).toHaveLength(0);
  });
});

// ---- O19-L14c: change a role ------------------------------------------------
describe("admin staff role change (O19-L14c)", () => {
  beforeEach(() => {
    resetRateLimits();
    ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
    ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
    store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [] };
  });
  const setRole = (id: unknown, role: unknown, o: Parameters<typeof patch>[1] = {}, reason = "new duties") =>
    patch({ id, action: "set_role", role, reason }, o);
  const BREAK_GLASS = { cookie: null, origin: null, token: "p".repeat(48) };

  it("no session is 401", async () => {
    await seedTeam();
    expect((await setRole(3, "lead_inbox_agent", { cookie: null, origin: null })).status).toBe(401);
    expect(userRow(3).role).toBe("admin");
  });

  it("Admin is 403 and nothing changes", async () => {
    await seedTeam("admin");
    expect((await setRole(3, "super_admin")).status).toBe(403);
    expect(userRow(3).role).toBe("admin");
    expect(manageAudit().filter((a) => a.result === "success")).toHaveLength(0); // the refusal itself is audited as denied
  });

  it("without a fresh MFA step-up it is 403 step_up_required and nothing changes", async () => {
    await seedTeam("super_admin", false);
    const r = await setRole(3, "lead_inbox_agent");
    expect(r.status).toBe(403);
    expect(await errCode(r)).toBe("step_up_required");
    expect(userRow(3).role).toBe("admin");
    expect(manageAudit().filter((a) => a.result === "success")).toHaveLength(0); // the refusal itself is audited as denied
  });

  it("a cross-origin or origin-less write is refused", async () => {
    await seedTeam();
    expect((await setRole(3, "lead_inbox_agent", { origin: "https://evil.example" })).status).toBe(403);
    expect((await setRole(3, "lead_inbox_agent", { origin: null })).status).toBe(403);
    expect(userRow(3).role).toBe("admin");
  });

  it("the change works, ends only that user's sessions, and is audited once with before and after", async () => {
    await seedTeam();
    expect((await call(COOKIE2)).status).toBe(403); // live admin session
    const keep = store.tables.staff_sessions.find((x) => x.userId === 1)!.expiresAt;
    const r = await setRole(3, "lead_inbox_agent");
    expect(r.status).toBe(200);
    expect(((await r.json()) as { data: Record<string, unknown> }).data).toMatchObject({ id: 3, role: "lead_inbox_agent", changed: true });
    expect(userRow(3).role).toBe("lead_inbox_agent");
    expect(Date.parse(String(store.tables.staff_sessions.find((x) => x.userId === 3)!.expiresAt))).toBeLessThanOrEqual(Date.now());
    expect(store.tables.staff_sessions.find((x) => x.userId === 1)!.expiresAt).toBe(keep);
    expect((await call(COOKIE2)).status).toBe(401);
    const rows = manageAudit();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", actorId: 1, targetType: "staff_user", targetId: "3", reason: "new duties" });
    expect(JSON.parse(rows[0].beforeJson as string)).toEqual({ role: "admin" });
    expect(JSON.parse(rows[0].afterJson as string)).toEqual({ role: "lead_inbox_agent" });
  });

  it("you cannot change your own role (409, nothing written)", async () => {
    await seedTeam();
    const r = await setRole(1, "admin");
    expect(r.status).toBe(409);
    expect(await errCode(r)).toBe("conflict");
    expect(userRow(1).role).toBe("super_admin");
    expect(manageAudit()).toHaveLength(0);
  });

  it("the last active Super Admin cannot be demoted and nothing is written; with two, one can", async () => {
    await seedTeam();
    expect((await setRole(4, "admin")).status).toBe(200); // 1 and 4 active: ok
    expect(userRow(4).role).toBe("admin");
    expect(manageAudit()).toHaveLength(1);
    const expiresBefore = store.tables.staff_sessions.find((s) => s.userId === 1)!.expiresAt;
    const auditBefore = store.tables.admin_audit.length;
    const r = await setRole(1, "admin", BREAK_GLASS); // user 1 is now the only active super admin
    expect(r.status).toBe(409);
    expect(await errCode(r)).toBe("conflict");
    expect(userRow(1).role).toBe("super_admin");
    expect(store.tables.staff_sessions.find((s) => s.userId === 1)!.expiresAt).toBe(expiresBefore);
    expect(store.tables.admin_audit).toHaveLength(auditBefore);
    expect(manageAudit()).toHaveLength(1);
  });

  it("the same role is 200 changed:false with no audit row and sessions kept", async () => {
    await seedTeam();
    const keep = store.tables.staff_sessions.find((x) => x.userId === 3)!.expiresAt;
    const r = await setRole(3, "admin");
    expect(r.status).toBe(200);
    expect(((await r.json()) as { data: { changed: boolean } }).data.changed).toBe(false);
    expect(store.tables.staff_sessions.find((x) => x.userId === 3)!.expiresAt).toBe(keep);
    expect(manageAudit()).toHaveLength(0);
  });

  it("a missing or unknown role, or a blank reason, is 422; an unknown id is 404; nothing changes", async () => {
    await seedTeam();
    for (const body of [
      { id: 3, action: "set_role", reason: "x" },
      { id: 3, action: "set_role", role: "owner", reason: "x" },
      { id: 3, action: "set_role", role: 5, reason: "x" },
      { id: 3, action: "set_role", role: "super_admin", reason: "   " },
      { id: 3, action: "set_role", role: "super_admin", reason: "abcd" },
      { id: 3, action: "set_role", role: "super_admin" },
    ]) expect((await patch(body)).status, JSON.stringify(body)).toBe(422);
    expect((await setRole(999, "admin")).status).toBe(404);
    expect(userRow(3).role).toBe("admin");
    expect(manageAudit()).toHaveLength(0);
  });

  it("the screen has a role select behind staff:manage, and EN and AR copy for it", () => {
    const src = read("components/admin/admin-staff.tsx");
    expect(src).toContain('"set_role"');
    expect(src).toContain("S.roleLabel");
    expect(src).toContain("canManage &&");
    const a = adminCopy.ar.staff;
    for (const v of [a.changeRole, a.roleLabel, a.sameRole, a.refusedRole]) expect(v).toMatch(/[\u0600-\u06ff]/);
    // The confirm names the person, the old role and the new role (judges PR #57).
    const en = adminCopy.en.staff.confirmRole("Sam", "Admin", "Super Admin");
    expect(en).toContain("Sam");
    expect(en).toMatch(/from Admin to Super Admin/);
    const ar = adminCopy.ar.staff.confirmRole("سمير", "مدير", "مدير عام");
    expect(ar).toContain("سمير");
    expect(ar).toMatch(/من مدير إلى مدير عام/);
    expect(src).toContain("S.confirmRole(row.displayName, t.roles[row.role");
    expect(adminCopy.ar.staff.doneRole("سمير", "مدير")).toContain("سمير");
  });
});

describe("admin staff screen (O19-L14a)", () => {
  it("EN and AR staff copy have the same keys and Arabic text", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(adminCopy.ar.staff)).toEqual(keys(adminCopy.en.staff));
    const a = adminCopy.ar.staff;
    for (const v of [a.tab, a.heading, a.intro, a.readOnly, a.mfaOn, a.disabled, a.never, a.disable, a.restore, a.reasonLabel, a.confirm, a.refused]) expect(v).toMatch(/[\u0600-\u06ff]/);
    expect(adminCopy.en.staff.confirmDisable("Sam")).toContain("Sam");
    expect(adminCopy.ar.staff.doneRestored("سمير")).toContain("سمير");
    expect(adminCopy.en.staff.count(1)).toBeTruthy();
    expect(adminCopy.ar.staff.count(3)).toBeTruthy();
  });

  it("the Staff tab and screen are shown only with staff:view", () => {
    const src = read("components/admin/admin-app.tsx");
    expect(src).toContain("adminNavGroups(user.permissions)"); // tab list gated per permission in lib/admin/copy.ts (test/admin-layout.test.ts)
    expect(src).toContain('activeSection === "staff" && user.permissions.includes("staff:view")');
    expect(src).toContain("<AdminStaff");
  });

  it("the screen writes only with staff:manage, behind a reason and a confirm step", () => {
    const src = read("components/admin/admin-staff.tsx");
    expect(src).toContain("/api/v1/admin/staff");
    expect(src).toContain('method: "PATCH"');
    expect(src).not.toMatch(/method:\s*"(POST|PUT|DELETE)"/);
    expect(src).toContain("canManage &&");
    expect(src).toContain("<ReasonConfirm"); // LM-ADM-13: shared preview + reason step
    expect(src).toContain("S.confirm");
    const app = read("components/admin/admin-app.tsx");
    expect(app).toContain('canManage={user.permissions.includes("staff:manage")}');
  });
});
