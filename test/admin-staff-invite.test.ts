// O19-L14d staff invite on the fake store: route tests for the invite and the
// set-up link (401, 403, step-up, origin, duplicate, bad body, link shown once,
// hash only, audit without the token, same error for bad / used / expired).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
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

import * as inviteRoute from "@/app/api/v1/admin/staff/invite/route";
import * as staffRoute from "@/app/api/v1/admin/staff/route";
import * as setupRoute from "@/app/api/v1/admin/auth/setup/route";
import { adminCopy } from "@/lib/admin/copy";
import { inviteCopy, setupCopy } from "@/lib/admin/staff-invite-copy";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { verifyPassphrase } from "@/lib/api/staff-password";
import { ROUTE_PERMISSIONS, STEP_UP_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const COOKIE = "s".repeat(40);
const HASH = "pbkdf2-sha256$1$SECRETSALT$SECRETHASHVALUE";
const PASS = "a long enough passphrase"; // test-only
const iso = () => new Date().toISOString();
let ipn = 0;

const mkUser = (id: number, role: string) => ({
  passwordHash: HASH, failedCount: 0, mfaLastStep: 0, mfaSecretEnc: "v1:x:y", id,
  email: `u${id}@example.test`, displayName: `U${id}`, role, createdAt: iso(), disabledAt: null, lockedUntil: null, mfaEnabledAt: iso(),
});
async function seed(role = "super_admin", stepUp = true) {
  store.tables.staff_users = [mkUser(1, role), mkUser(2, "admin")];
  store.tables.staff_invites = [];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: iso(), lastSeenAt: iso(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: stepUp ? iso() : null,
  }];
}
const GOOD = { email: "New.Person@Example.test", displayName: "New Person", role: "admin", reason: "joins support" };
const invite = (body: unknown, o: { cookie?: string | null; origin?: string | null } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.99.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  if (o.cookie !== null) headers.cookie = `${SESSION_COOKIE}=${o.cookie ?? COOKIE}`;
  return inviteRoute.POST(new Request("https://x.test/api/v1/admin/staff/invite", { method: "POST", headers, body: JSON.stringify(body) }));
};
const setup = (body: unknown, o: { origin?: string | null; ip?: string } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": o.ip ?? `10.77.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  return setupRoute.POST(new Request("https://x.test/api/v1/admin/auth/setup", { method: "POST", headers, body: JSON.stringify(body) }));
};
type Invited = { data: { id: number; role: string; expiresAt: string; setupPath: string } };
async function doInvite() {
  const r = await invite(GOOD);
  expect(r.status).toBe(200);
  const body = (await r.json()) as Invited;
  const token = new URLSearchParams(body.data.setupPath.split("#")[1]).get("token")!;
  return { ...body.data, token };
}
const err = async (r: Response) => {
  const j = (await r.json()) as { error: { code: string; message: string } };
  return { status: r.status, code: j.error.code, message: j.error.message };
};
const manageAudit = () => store.tables.admin_audit.filter((a) => a.action === "staff:manage");

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [], staff_invites: [] };
});

describe("staff invite route (O19-L14d)", () => {
  it("staff:manage is Super Admin only and needs a step-up", () => {
    expect(ROUTE_PERMISSIONS["POST /api/v1/admin/staff/invite"]).toBe("staff:manage");
    expect(roleHas("admin", "staff:manage")).toBe(false);
    expect(STEP_UP_PERMISSIONS).toContain("staff:manage");
  });

  it("no session is 401, Admin is 403, and nothing is created", async () => {
    await seed();
    expect((await invite(GOOD, { cookie: null, origin: null })).status).toBe(401);
    await seed("admin");
    expect((await invite(GOOD)).status).toBe(403);
    expect(store.tables.staff_users).toHaveLength(2);
    expect(store.tables.staff_invites).toHaveLength(0);
  });

  it("without a fresh step-up it is 403 step_up_required", async () => {
    await seed("super_admin", false);
    const e = await err(await invite(GOOD));
    expect(e).toMatchObject({ status: 403, code: "step_up_required" });
    expect(store.tables.staff_users).toHaveLength(2);
  });

  it("a cross-origin or origin-less write is refused", async () => {
    await seed();
    expect((await invite(GOOD, { origin: "https://evil.example" })).status).toBe(403);
    expect((await invite(GOOD, { origin: null })).status).toBe(403);
    expect(store.tables.staff_users).toHaveLength(2);
  });

  it("a duplicate email (any case) is 409 and writes nothing", async () => {
    await seed();
    const r = await invite({ ...GOOD, email: "U2@EXAMPLE.TEST" });
    expect(await err(r)).toMatchObject({ status: 409, code: "conflict" });
    expect(store.tables.staff_users).toHaveLength(2);
    expect(store.tables.staff_invites).toHaveLength(0);
    expect(manageAudit()).toHaveLength(0);
  });

  it("a bad body is 422 and writes nothing", async () => {
    await seed();
    for (const body of [
      { ...GOOD, email: "not-an-email" },
      { ...GOOD, displayName: "  " },
      { ...GOOD, role: "owner" },
      { ...GOOD, reason: "   " },
      { email: GOOD.email },
    ]) expect((await invite(body)).status, JSON.stringify(body)).toBe(422);
    expect(store.tables.staff_users).toHaveLength(2);
    expect(store.tables.staff_invites).toHaveLength(0);
  });

  it("creates the account, shows the link once, stores only the hash, audits without the token", async () => {
    await seed();
    const logs: unknown[] = [];
    const spies = (["log", "info", "warn", "error"] as const).map((m) => vi.spyOn(console, m).mockImplementation((...a: unknown[]) => { logs.push(a); }));
    let made;
    try {
      made = await doInvite();
    } finally {
      for (const s of spies) s.mockRestore();
    }
    expect(made.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(made.setupPath).toBe(`/admin/setup#token=${made.token}`);
    const user = store.tables.staff_users.find((u) => u.id === made.id)!;
    expect(user).toMatchObject({ email: "new.person@example.test", role: "admin", displayName: "New Person" });
    expect(String(user.passwordHash).startsWith("pbkdf2-sha256$")).toBe(true);
    expect(await verifyPassphrase(PASS, String(user.passwordHash))).toBe(false);
    const row = store.tables.staff_invites[0];
    expect(row).toMatchObject({ userId: made.id, tokenHash: await sha256Hex(made.token) });
    expect(row.usedAt ?? null).toBeNull();
    expect(Date.parse(String(row.expiresAt)) - Date.parse(String(row.createdAt))).toBe(72 * 3_600_000);
    // The token is nowhere in storage, in the audit rows, in the log, or in a later list.
    expect(JSON.stringify(store.tables)).not.toContain(made.token);
    expect(JSON.stringify(logs)).not.toContain(made.token);
    const rows = manageAudit();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", actorId: 1, targetType: "staff_user", targetId: String(made.id) });
    expect(JSON.parse(String(rows[0].afterJson))).toEqual({ invited: true, role: "admin" });
    expect(JSON.stringify(store.tables.admin_audit)).not.toContain("example.test");
    const list = await staffRoute.GET(new Request("https://x.test/api/v1/admin/staff", {
      headers: { "X-Real-IP": `10.96.0.${++ipn}`, cookie: `${SESSION_COOKIE}=${COOKIE}` },
    }));
    const listText = await list.text();
    expect(listText).not.toContain(made.token);
    // Judges PR #58: a never-used invite is labelled pending in the list.
    const listed = (JSON.parse(listText) as { data: { staff: Array<{ id: number; status: string }> } }).data.staff;
    expect(listed.find((x) => x.id === made.id)?.status).toBe("pending");
    expect(listed.find((x) => x.id === 1)?.status).toBe("active");
    expect(adminCopy.en.staff.pending).toMatch(/not set up/);
    expect(adminCopy.ar.staff.pending).toMatch(/[\u0600-\u06ff]/);
    expect(readFileSync("components/admin/admin-staff.tsx", "utf8")).toContain("row.status === \"pending\" ? S.pending");
  });

  it("two invites get different tokens", async () => {
    await seed();
    const a = await doInvite();
    store.tables.staff_users = store.tables.staff_users.filter((u) => u.id !== a.id);
    const b = await doInvite();
    expect(a.token).not.toBe(b.token);
  });
});

describe("staff set-up link (O19-L14d)", () => {
  const errOf = async (r: Response) => {
    const e = await err(r);
    return e;
  };

  it("sets the passphrase, uses the token up, and audits once more", async () => {
    await seed();
    const made = await doInvite();
    const r = await setup({ token: made.token, passphrase: PASS });
    expect(r.status).toBe(200);
    const user = store.tables.staff_users.find((u) => u.id === made.id)!;
    expect(await verifyPassphrase(PASS, String(user.passwordHash))).toBe(true);
    expect(store.tables.staff_invites[0].usedAt).toBeTruthy();
    const after = await staffRoute.GET(new Request("https://x.test/api/v1/admin/staff", {
      headers: { "X-Real-IP": `10.96.0.${++ipn}`, cookie: `${SESSION_COOKIE}=${COOKIE}` },
    }));
    const afterList = ((await after.json()) as { data: { staff: Array<{ id: number; status: string }> } }).data.staff;
    expect(afterList.find((x) => x.id === made.id)?.status).toBe("active");
    // The invite is staff:manage; the set-up is its own action auth:setup (review r1 point 3).
    expect(manageAudit()).toHaveLength(1);
    const rows = store.tables.admin_audit.filter((a) => a.action === "auth:setup");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorType: "anonymous", actorId: made.id, targetId: String(made.id), result: "success" });
    expect(JSON.stringify(store.tables.admin_audit)).not.toContain(made.token);
  });

  it("a bad, used, expired or disabled-user token gets the same error and changes nothing", async () => {
    await seed();
    const made = await doInvite();
    const bad = await errOf(await setup({ token: "z".repeat(43), passphrase: PASS }));
    expect(bad).toMatchObject({ status: 404, code: "not_found" });
    // expired
    store.tables.staff_invites[0].expiresAt = new Date(Date.now() - 1000).toISOString();
    expect(await errOf(await setup({ token: made.token, passphrase: PASS }))).toEqual(bad);
    // disabled user
    store.tables.staff_invites[0].expiresAt = new Date(Date.now() + 60_000).toISOString();
    store.tables.staff_users.find((u) => u.id === made.id)!.disabledAt = iso();
    expect(await errOf(await setup({ token: made.token, passphrase: PASS }))).toEqual(bad);
    store.tables.staff_users.find((u) => u.id === made.id)!.disabledAt = null;
    const hashBefore = store.tables.staff_users.find((u) => u.id === made.id)!.passwordHash;
    expect(store.tables.staff_invites[0].usedAt ?? null).toBeNull();
    // used: works once, then the same error
    expect((await setup({ token: made.token, passphrase: PASS })).status).toBe(200);
    expect(store.tables.staff_users.find((u) => u.id === made.id)!.passwordHash).not.toBe(hashBefore);
    expect(await errOf(await setup({ token: made.token, passphrase: "another long passphrase" }))).toEqual(bad);
    expect(await verifyPassphrase(PASS, String(store.tables.staff_users.find((u) => u.id === made.id)!.passwordHash))).toBe(true);
  });

  it("a short passphrase is 422 and the token stays open; a cross-origin call is 403", async () => {
    await seed();
    const made = await doInvite();
    expect((await setup({ token: made.token, passphrase: "short" })).status).toBe(422);
    expect((await setup({ token: made.token, passphrase: PASS }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await setup({ token: made.token, passphrase: PASS }, { origin: null })).status).toBe(403);
    expect(store.tables.staff_invites[0].usedAt ?? null).toBeNull();
  });

  it("is rate limited per IP like sign-in (11th try is 429)", async () => {
    await seed();
    for (let i = 0; i < 10; i++) expect((await setup({ token: "z".repeat(43), passphrase: PASS }, { ip: "10.55.0.1" })).status).toBe(404);
    expect((await setup({ token: "z".repeat(43), passphrase: PASS }, { ip: "10.55.0.1" })).status).toBe(429);
  });
});

describe("staff invite screens (O19-L14d)", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  it("EN and AR copy have the same keys and Arabic text", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(inviteCopy.ar)).toEqual(keys(inviteCopy.en));
    expect(keys(setupCopy.ar)).toEqual(keys(setupCopy.en));
    for (const v of [inviteCopy.ar.heading, inviteCopy.ar.linkWarning, inviteCopy.ar.copy, setupCopy.ar.heading, setupCopy.ar.invalid, setupCopy.ar.done]) expect(v).toMatch(/[\u0600-\u06ff]/);
    expect(inviteCopy.ar.created("سمير")).toContain("سمير");
    expect(inviteCopy.en.linkWarning).toMatch(/once/i);
    expect(Object.keys(adminCopy.en.roles).length).toBe(3);
  });

  it("the invite form shows only with staff:manage and the link is state only", () => {
    expect(read("components/admin/admin-staff.tsx")).toMatch(/canManage && \(\s*<AdminStaffInvite/);
    const src = read("components/admin/admin-staff-invite.tsx");
    expect(src).toContain("/api/v1/admin/staff/invite");
    expect(src).not.toMatch(/localStorage|sessionStorage|console\./);
    expect(src).toContain("linkWarning");
  });

  it("the set-up page is noindex and never stores the token", () => {
    const page = read("app/admin/setup/page.tsx");
    expect(page).toContain("index: false");
    const src = read("components/admin/admin-setup.tsx");
    expect(src).not.toMatch(/localStorage|sessionStorage|console\./);
    expect(src).toContain("/api/v1/admin/auth/setup");
  });
});
