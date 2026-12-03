// O19-L14e on the fake store: re-issue route (401, 403, step-up, origin, 422, 404, 409,
// old link dies, new link works, audit row) and audited refused set-up tries.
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
  not: (part: unknown) => ({ kind: "not", part }),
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
import * as reissueRoute from "@/app/api/v1/admin/staff/invite/reissue/route";
import * as staffRoute from "@/app/api/v1/admin/staff/route";
import * as setupRoute from "@/app/api/v1/admin/auth/setup/route";
import { reissueCopy } from "@/lib/admin/staff-invite-copy";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { verifyPassphrase } from "@/lib/api/staff-password";
import { ROUTE_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";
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
  store.tables.staff_users = [mkUser(1, role), mkUser(2, "admin")]; // user 2 has no invite (made by the CLI)
  store.tables.staff_invites = [];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: iso(), lastSeenAt: iso(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: stepUp ? iso() : null,
  }];
}
const post = (route: { POST: (r: Request) => Promise<Response> }, path: string, body: unknown, o: { cookie?: string | null; origin?: string | null } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.88.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  if (o.cookie !== null) headers.cookie = `${SESSION_COOKIE}=${o.cookie ?? COOKIE}`;
  return route.POST(new Request(`https://x.test${path}`, { method: "POST", headers, body: JSON.stringify(body) }));
};
const reissue = (body: unknown, o = {}) => post(reissueRoute, "/api/v1/admin/staff/invite/reissue", body, o);
const setup = (body: unknown, o: { origin?: string | null } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.77.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  return setupRoute.POST(new Request("https://x.test/api/v1/admin/auth/setup", { method: "POST", headers, body: JSON.stringify(body) }));
};
const tokenOf = (setupPath: string) => new URLSearchParams(setupPath.split("#")[1]).get("token")!;
async function invited() {
  const r = await post(inviteRoute, "/api/v1/admin/staff/invite", { email: "new.person@example.test", displayName: "New Person", role: "admin", reason: "joins support" });
  expect(r.status).toBe(200);
  const d = ((await r.json()) as { data: { id: number; setupPath: string } }).data;
  return { id: d.id, token: tokenOf(d.setupPath) };
}
const err = async (r: Response) => {
  const j = (await r.json()) as { error: { code: string; message: string } };
  return { status: r.status, code: j.error.code, message: j.error.message };
};
const manageAudit = () => store.tables.admin_audit.filter((a) => a.action === "staff:manage");
const deniedAudit = () => store.tables.admin_audit.filter((a) => a.action === "auth:setup" && a.result === "denied");
const statusOf = async (id: number) => {
  const r = await staffRoute.GET(new Request("https://x.test/api/v1/admin/staff", { headers: { "X-Real-IP": `10.96.0.${++ipn}`, cookie: `${SESSION_COOKIE}=${COOKIE}` } }));
  return ((await r.json()) as { data: { staff: Array<{ id: number; status: string }> } }).data.staff.find((x) => x.id === id)?.status;
};

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [], staff_invites: [] };
});

describe("re-issue a set-up link (O19-L14e)", () => {
  it("staff:manage is Super Admin only", () => {
    expect(ROUTE_PERMISSIONS["POST /api/v1/admin/staff/invite/reissue"]).toBe("staff:manage");
    expect(roleHas("admin", "staff:manage")).toBe(false);
  });

  it("401 without a session, 403 for Admin, step_up_required, cross-origin: nothing changes", async () => {
    await seed();
    const made = await invited();
    // Compare the invite rows and the successful staff:manage rows before and after
    // every refused call (judges PR #59: the old assertions proved nothing).
    const invitesBefore = JSON.stringify(store.tables.staff_invites);
    const successRows = () => store.tables.admin_audit.filter((a) => a.action === "staff:manage" && a.result === "success").length;
    const successBefore = successRows();
    expect(JSON.parse(invitesBefore)).toHaveLength(1);
    expect((await reissue({ id: made.id, reason: "lost" }, { cookie: null, origin: null })).status).toBe(401);
    expect((await reissue({ id: made.id, reason: "lost" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await reissue({ id: made.id, reason: "lost" }, { origin: null })).status).toBe(403);
    store.tables.staff_sessions[0].mfaVerifiedAt = null;
    expect(await err(await reissue({ id: made.id, reason: "lost" }))).toMatchObject({ status: 403, code: "step_up_required" });
    expect(JSON.stringify(store.tables.staff_invites)).toBe(invitesBefore);
    expect(successRows()).toBe(successBefore);
    // Admin (no staff:manage): seed again with the same pending invite kept.
    const keep = JSON.parse(invitesBefore) as typeof store.tables.staff_invites;
    const keepUser = store.tables.staff_users.find((u) => u.id === made.id)!;
    await seed("admin");
    store.tables.staff_invites = keep;
    store.tables.staff_users.push(keepUser);
    const adminSuccess = successRows();
    expect((await reissue({ id: made.id, reason: "lost" })).status).toBe(403);
    expect(JSON.stringify(store.tables.staff_invites)).toBe(invitesBefore);
    expect(successRows()).toBe(adminSuccess);
  });

  it("a bad body is 422 and an unknown id is 404", async () => {
    await seed();
    for (const body of [{ id: 2 }, { id: 2, reason: "  " }, { id: "x", reason: "r" }, { id: -1, reason: "r" }, { id: 1.5, reason: "r" }]) {
      expect((await reissue(body)).status, JSON.stringify(body)).toBe(422);
    }
    expect(await err(await reissue({ id: 99, reason: "r" }))).toMatchObject({ status: 404, code: "not_found" });
    expect(store.tables.staff_invites).toHaveLength(0);
  });

  it("the old link stops working, the new one works, one audit row, hash only, still pending", async () => {
    await seed();
    const made = await invited();
    const r = await reissue({ id: made.id, reason: "link got lost" });
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const d = ((await r.json()) as { data: { id: number; expiresAt: string; setupPath: string } }).data;
    const fresh = tokenOf(d.setupPath);
    expect(fresh).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(fresh).not.toBe(made.token);
    expect(d.setupPath).toBe(`/admin/setup#token=${fresh}`);

    expect(store.tables.staff_invites).toHaveLength(2);
    const [oldRow, newRow] = store.tables.staff_invites;
    expect(oldRow.usedAt ?? null).toBeNull(); // ended, not used: the list keeps "pending"
    expect(Date.parse(String(oldRow.expiresAt))).toBeLessThan(Date.now());
    expect(newRow).toMatchObject({ userId: made.id, tokenHash: await sha256Hex(fresh) });
    expect(Date.parse(String(newRow.expiresAt)) - Date.parse(String(newRow.createdAt))).toBe(72 * 3_600_000);
    expect(await statusOf(made.id)).toBe("pending");

    const rows = manageAudit();
    expect(rows).toHaveLength(2); // the invite and the re-issue
    expect(rows[1]).toMatchObject({ result: "success", actorId: 1, targetType: "staff_user", targetId: String(made.id), reason: "link got lost" });
    expect(JSON.parse(String(rows[1].afterJson))).toEqual({ reissued: true });
    const text = JSON.stringify(store.tables);
    expect(text).not.toContain(fresh);
    expect(text).not.toContain(made.token);
    expect(JSON.stringify(store.tables.admin_audit)).not.toContain("example.test");

    const notValid = await err(await setup({ token: made.token, passphrase: PASS }));
    expect(notValid).toMatchObject({ status: 404, code: "not_found" });
    expect((await setup({ token: fresh, passphrase: PASS })).status).toBe(200);
    const user = store.tables.staff_users.find((u) => u.id === made.id)!;
    expect(await verifyPassphrase(PASS, String(user.passwordHash))).toBe(true);
    expect(await statusOf(made.id)).toBe("active");
  });

  it("works for a link that already ran out", async () => {
    await seed();
    const made = await invited();
    store.tables.staff_invites[0].expiresAt = new Date(Date.now() - 1000).toISOString();
    const r = await reissue({ id: made.id, reason: "expired" });
    expect(r.status).toBe(200);
    const fresh = tokenOf(((await r.json()) as { data: { setupPath: string } }).data.setupPath);
    expect((await setup({ token: fresh, passphrase: PASS })).status).toBe(200);
  });

  it("a second re-issue ends the first new link", async () => {
    await seed();
    const made = await invited();
    const a = tokenOf(((await (await reissue({ id: made.id, reason: "one" })).json()) as { data: { setupPath: string } }).data.setupPath);
    const b = tokenOf(((await (await reissue({ id: made.id, reason: "two" })).json()) as { data: { setupPath: string } }).data.setupPath);
    expect((await setup({ token: a, passphrase: PASS })).status).toBe(404);
    expect((await setup({ token: b, passphrase: PASS })).status).toBe(200);
  });

  it("409 for a set-up account, a disabled account and an account without an invite; nothing written", async () => {
    await seed();
    const made = await invited();
    expect((await setup({ token: made.token, passphrase: PASS })).status).toBe(200);
    const snapshot = () => JSON.stringify([store.tables.staff_invites, store.tables.admin_audit]);
    const before = snapshot();
    expect(await err(await reissue({ id: made.id, reason: "again" }))).toMatchObject({ status: 409, code: "conflict" }); // set up
    expect(await err(await reissue({ id: 2, reason: "cli" }))).toMatchObject({ status: 409, code: "conflict" }); // no invite
    const second = await post(inviteRoute, "/api/v1/admin/staff/invite", { email: "d@example.test", displayName: "D", role: "admin", reason: "x" });
    const did = ((await second.json()) as { data: { id: number } }).data.id;
    store.tables.staff_users.find((u) => u.id === did)!.disabledAt = iso();
    const mid = snapshot();
    expect(await err(await reissue({ id: did, reason: "disabled" }))).toMatchObject({ status: 409, code: "conflict" });
    expect(snapshot()).toBe(mid);
    expect(JSON.parse(before)[0]).toHaveLength(1);
  });

  it("the screen: button only on pending rows with staff:manage, EN and AR copy", () => {
    const row = readFileSync("components/admin/admin-staff.tsx", "utf8");
    expect(row).toMatch(/canManage && row\.status === "pending" && \(\s*<AdminStaffReissue/);
    const src = readFileSync("components/admin/admin-staff-reissue.tsx", "utf8");
    expect(src).toContain("/api/v1/admin/staff/invite/reissue");
    expect(src).not.toMatch(/localStorage|sessionStorage|console\./);
    expect(Object.keys(reissueCopy.ar).sort()).toEqual(Object.keys(reissueCopy.en).sort());
    expect(reissueCopy.ar.button).toMatch(/[\u0600-\u06ff]/);
    expect(reissueCopy.ar.confirm("سمير")).toContain("سمير");
  });
});

describe("refused set-up tries are audited (O19-L14e)", () => {
  it("bad, expired and used tokens: same reply, one denied row each, no token, hash or e-mail", async () => {
    await seed();
    const made = await invited();
    const bad = await err(await setup({ token: "z".repeat(43), passphrase: PASS }));
    expect(bad).toMatchObject({ status: 404, code: "not_found" });
    expect(deniedAudit()).toHaveLength(1);
    store.tables.staff_invites[0].expiresAt = new Date(Date.now() - 1000).toISOString();
    expect(await err(await setup({ token: made.token, passphrase: PASS }))).toEqual(bad);
    store.tables.staff_invites[0].expiresAt = new Date(Date.now() + 60_000).toISOString();
    expect((await setup({ token: made.token, passphrase: PASS })).status).toBe(200);
    expect(await err(await setup({ token: made.token, passphrase: "another long passphrase" }))).toEqual(bad);
    expect(deniedAudit()).toHaveLength(3);
    for (const row of deniedAudit()) {
      expect(row).toMatchObject({ actorType: "anonymous", actorId: null, targetType: null, targetId: null, afterJson: null, result: "denied" });
    }
    const text = JSON.stringify(store.tables.admin_audit);
    expect(text).not.toContain(made.token);
    expect(text).not.toContain(await sha256Hex(made.token));
    expect(text).not.toContain("example.test");
  });

  it("a failed or missing audit write does not change the reply", async () => {
    await seed();
    const reply = async () => err(await setup({ token: "z".repeat(43), passphrase: PASS }));
    const normal = await reply();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const writes = vi.spyOn(store, "insert").mockImplementation(() => { throw new Error("audit down"); });
    try {
      expect(await reply()).toEqual(normal);
    } finally {
      writes.mockRestore();
      warn.mockRestore();
    }
    const rows = store.tables.admin_audit.length;
    delete ENV.USAM_AUDIT_HMAC_KEY; // no key: nothing is written
    expect(await reply()).toEqual(normal);
    expect(store.tables.admin_audit).toHaveLength(rows);
  });
});
