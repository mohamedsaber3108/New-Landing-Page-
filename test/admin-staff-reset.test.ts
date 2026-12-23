// P6.7 on the fake store: a Super Admin resets the MFA or the passphrase of a set-up account.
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
import * as resetRoute from "@/app/api/v1/admin/staff/reset/route";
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

const reset = (body: unknown, o = {}) => post(resetRoute, "/api/v1/admin/staff/reset", body, o);
void reissue; void deniedAudit; void reissueCopy; void statusOf;

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [], staff_invites: [], staff_backup_codes: [] };
});

describe("reset MFA or passphrase (P6.7)", () => {
  it("needs staff:manage (Super Admin) and step-up", async () => {
    expect(ROUTE_PERMISSIONS["POST /api/v1/admin/staff/reset"]).toBe("staff:manage");
    await seed("admin");
    expect((await reset({ id: 2, mode: "mfa", reason: "lost phone" })).status).toBe(403);
    await seed("super_admin", false);
    expect(await err(await reset({ id: 2, mode: "mfa", reason: "lost phone" }))).toMatchObject({ status: 403, code: "step_up_required" });
    expect(store.tables.staff_users.find((u) => u.id === 2)!.mfaSecretEnc).toBe("v1:x:y");
  });
  it("never your own account; a short reason or a bad mode is 422; unknown id 404", async () => {
    await seed();
    expect(await err(await reset({ id: 1, mode: "mfa", reason: "lost phone" }))).toMatchObject({ status: 409, code: "conflict" });
    expect((await reset({ id: 2, mode: "nope", reason: "lost phone" })).status).toBe(422);
    expect((await reset({ id: 2, mode: "mfa", reason: "x" })).status).toBe(422);
    expect((await reset({ id: 99, mode: "mfa", reason: "lost phone" })).status).toBe(404);
  });
  it("mfa: clears the secret, retires unused codes (kept, marked used), ends sessions, one audit row", async () => {
    await seed();
    store.tables.staff_backup_codes = [{ id: 1, userId: 2, codeHash: "h1", createdAt: iso(), usedAt: null }, { id: 2, userId: 2, codeHash: "h2", createdAt: iso(), usedAt: "2026-01-01T00:00:00.000Z" }];
    store.tables.staff_sessions.push({ id: "other", userId: 2, createdAt: iso(), lastSeenAt: iso(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(), ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: null });
    const r = await reset({ id: 2, mode: "mfa", reason: "lost phone" });
    expect(r.status).toBe(200);
    const u = store.tables.staff_users.find((x) => x.id === 2)!;
    expect(u.mfaSecretEnc).toBeNull();
    expect(u.mfaEnabledAt).toBeNull();
    expect(u.passwordHash).toBe(HASH);
    expect(store.tables.staff_backup_codes).toHaveLength(2);
    expect(store.tables.staff_backup_codes.every((c) => c.usedAt)).toBe(true);
    expect(new Date(store.tables.staff_sessions.find((s) => s.id === "other")!.expiresAt as string).getTime()).toBeLessThanOrEqual(Date.now());
    expect(manageAudit()).toHaveLength(1);
    expect(JSON.parse(manageAudit()[0].afterJson as string)).toEqual({ reset: "mfa" });
  });
  it("passphrase: old passphrase stops, a one-time link (hash only) sets a new one, MFA kept", async () => {
    await seed();
    const r = await reset({ id: 2, mode: "passphrase", reason: "forgot it" });
    expect(r.status).toBe(200);
    const d = ((await r.json()) as { data: { setupPath: string; expiresAt: string } }).data;
    const token = tokenOf(d.setupPath);
    const u = store.tables.staff_users.find((x) => x.id === 2)!;
    expect(u.passwordHash).not.toBe(HASH);
    expect(u.mfaSecretEnc).toBe("v1:x:y");
    expect(JSON.stringify(store.tables.staff_invites)).not.toContain(token);
    expect(JSON.stringify(store.tables.admin_audit)).not.toContain(token);
    expect((await setup({ token, passphrase: PASS })).status).toBe(200);
    expect(await verifyPassphrase(PASS, store.tables.staff_users.find((x) => x.id === 2)!.passwordHash as string)).toBe(true);
    expect((await setup({ token, passphrase: PASS })).status).toBe(404);
  });
  it("a pending or disabled account is refused (409)", async () => {
    await seed();
    const made = await invited();
    expect((await reset({ id: made.id, mode: "passphrase", reason: "forgot it" })).status).toBe(409);
    store.tables.staff_users.find((x) => x.id === 2)!.disabledAt = iso();
    expect((await reset({ id: 2, mode: "mfa", reason: "lost phone" })).status).toBe(409);
  });
});

describe("staff list shows the last sign-in", () => {
  it("STAFF_LIST_FIELDS has lastSignInAt", async () => {
    const { STAFF_LIST_FIELDS } = await import("@/lib/api/admin-staff");
    expect(STAFF_LIST_FIELDS).toContain("lastSignInAt");
    void readFileSync;
  });
});
