// P2.1: the admin language is saved on the staff account (migration 0014) and comes back from auth/me.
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

import * as languageRoute from "@/app/api/v1/admin/auth/language/route";
import * as meRoute from "@/app/api/v1/admin/auth/me/route";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const COOKIE = "l".repeat(40);
const iso = () => new Date().toISOString();
let ipn = 0;

async function seed(language: string | null = null) {
  store.tables.staff_users = [{
    passwordHash: "pbkdf2-sha256$1$SALT$HASH", failedCount: 0, mfaLastStep: 0, mfaSecretEnc: "v1:x:y", id: 1,
    email: "u1@example.test", displayName: "U1", role: "admin", createdAt: iso(), disabledAt: null, lockedUntil: null, mfaEnabledAt: iso(), language,
  }];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: iso(), lastSeenAt: iso(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: iso(),
  }];
  store.tables.admin_audit = [];
}
const patch = (body: unknown, o: { cookie?: string | null; origin?: string | null } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.77.0.${++ipn}` };
  if (o.origin !== null) headers.origin = o.origin ?? "https://x.test";
  if (o.cookie !== null) headers.cookie = `${SESSION_COOKIE}=${o.cookie ?? COOKIE}`;
  return languageRoute.PATCH(new Request("https://x.test/api/v1/admin/auth/language", { method: "PATCH", headers, body: JSON.stringify(body) }));
};

beforeEach(async () => {
  resetRateLimits();
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  await seed();
});

describe("admin language on the account", () => {
  it("saves ar or en for the signed-in staff member and writes one audit row", async () => {
    const res = await patch({ language: "en" });
    expect(res.status).toBe(200);
    expect(store.tables.staff_users[0].language).toBe("en");
    const rows = store.tables.admin_audit.filter((a) => a.action === "auth:language");
    expect(rows).toHaveLength(1);
    expect(rows[0].result).toBe("success");
  });

  it("auth/me returns the saved language, or null when none was chosen", async () => {
    const get = () => meRoute.GET(new Request("https://x.test/api/v1/admin/auth/me", { headers: { cookie: `${SESSION_COOKIE}=${COOKIE}` } }));
    expect(((await (await get()).json()) as { data: { user: { language: string | null } } }).data.user.language).toBeNull();
    await patch({ language: "ar" });
    expect(((await (await get()).json()) as { data: { user: { language: string | null } } }).data.user.language).toBe("ar");
  });

  it("refuses an unknown language, extra keys, no session and a foreign origin", async () => {
    expect((await patch({ language: "fr" })).status).toBe(422);
    expect((await patch({ language: "en", role: "super_admin" })).status).toBe(422);
    expect((await patch({ language: "en" }, { cookie: null })).status).toBe(401);
    expect((await patch({ language: "en" }, { origin: "https://evil.example" })).status).toBe(403);
    expect(store.tables.staff_users[0].language).toBeNull();
  });

  it("migration 0014 adds one nullable column and has a down file", () => {
    expect(readFileSync("drizzle/0014_staff_language.sql", "utf8").trim()).toBe("ALTER TABLE `staff_users` ADD `language` text;");
    expect(readFileSync("drizzle/down/0014_staff_language.down.sql", "utf8")).toContain("DROP COLUMN `language`");
  });
});
