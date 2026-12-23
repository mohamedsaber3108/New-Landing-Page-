// P6.8: a signed-in staff member changes their own passphrase (current one required, other sessions end).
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

import * as passRoute from "@/app/api/v1/admin/auth/passphrase/route";
import { hashPassphrase, verifyPassphrase } from "@/lib/api/staff-password";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const COOKIE = "w".repeat(40);
const iso = () => new Date().toISOString();
let ipn = 0;

const OLD = "the old long passphrase"; // test-only
const NEW = "a brand new long passphrase"; // test-only

async function seed() {
  store.tables.staff_users = [{
    passwordHash: await hashPassphrase(OLD, 1), failedCount: 0, mfaLastStep: 0, mfaSecretEnc: "v1:x:y", id: 1,
    email: "u1@example.test", displayName: "U1", role: "admin", createdAt: iso(), disabledAt: null, lockedUntil: null, mfaEnabledAt: iso(), language: null,
  }];
  const live = () => new Date(Date.now() + 3_600_000).toISOString();
  store.tables.staff_sessions = [
    { id: await sha256Hex(COOKIE), userId: 1, createdAt: iso(), lastSeenAt: iso(), expiresAt: live(), ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: iso() },
    { id: "other-device", userId: 1, createdAt: iso(), lastSeenAt: iso(), expiresAt: live(), ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: null },
  ];
  store.tables.admin_audit = [];
}
const post = (body: unknown, o: { cookie?: string | null; origin?: string | null } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.79.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  if (o.cookie !== null) headers.cookie = `${SESSION_COOKIE}=${o.cookie ?? COOKIE}`;
  return passRoute.POST(new Request("https://x.test/api/v1/admin/auth/passphrase", { method: "POST", headers, body: JSON.stringify(body) }));
};
const hash = () => store.tables.staff_users[0].passwordHash as string;
const alive = (id: string) => Date.parse(store.tables.staff_sessions.find((s) => s.id === id)!.expiresAt as string) > Date.now();

beforeEach(async () => {
  resetRateLimits();
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  await seed();
});

describe("change own passphrase (P6.8)", () => {
  it("with the right current passphrase: new one works, other sessions end, this one stays, one audit row without the text", async () => {
    const r = await post({ current: OLD, next: NEW });
    expect(r.status).toBe(200);
    expect(await verifyPassphrase(NEW, hash())).toBe(true);
    expect(await verifyPassphrase(OLD, hash())).toBe(false);
    expect(alive("other-device")).toBe(false);
    expect(store.tables.staff_sessions.filter((s) => Date.parse(s.expiresAt as string) > Date.now())).toHaveLength(1);
    const rows = store.tables.admin_audit.filter((a) => a.action === "auth:passphrase");
    expect(rows.map((a) => a.result)).toEqual(["success"]);
    expect(JSON.stringify(store.tables.admin_audit)).not.toContain(NEW);
  });
  it("a wrong current passphrase changes nothing and is logged as denied", async () => {
    const before = hash();
    const r = await post({ current: "not it at all", next: NEW });
    expect(r.status).toBe(422);
    expect(hash()).toBe(before);
    expect(alive("other-device")).toBe(true);
    expect(store.tables.admin_audit.filter((a) => a.action === "auth:passphrase").map((a) => a.result)).toEqual(["denied"]);
  });
  it("a weak or same passphrase is refused; no session is 401; another origin is 403", async () => {
    expect((await post({ current: OLD, next: "short" })).status).toBe(422);
    expect((await post({ current: OLD, next: OLD })).status).toBe(422);
    expect((await post({ current: OLD, next: NEW }, { cookie: null })).status).toBe(401);
    expect((await post({ current: OLD, next: NEW }, { origin: "https://evil.example" })).status).toBe(403);
    expect(await verifyPassphrase(OLD, hash())).toBe(true);
  });
});
