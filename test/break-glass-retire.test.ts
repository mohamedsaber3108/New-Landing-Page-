// R18 (SEC-06): the shared x-admin-token can be retired on a date the owner picks
// (USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD). Unset: unchanged. After that UTC day the
// token is refused with 403; a bad value counts as retired (fail closed).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import { breakGlassRetired } from "@/lib/api/admin-auth";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const get = (headers: Record<string, string>) =>
  leadsRoute.GET(new Request("https://x.test/api/v1/admin/leads", { headers: { "X-Real-IP": `10.98.0.${(++ip % 250) + 1}`, ...headers } }));
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  store.tables = { ...store.tables, admin_audit: [], enquiries: [] };
});
afterEach(() => {
  delete ENV.USAM_BREAK_GLASS_UNTIL;
});

describe("breakGlassRetired()", () => {
  it("unset or empty: not retired", () => {
    expect(breakGlassRetired()).toEqual({ retired: false, until: null });
    ENV.USAM_BREAK_GLASS_UNTIL = "  ";
    expect(breakGlassRetired().retired).toBe(false);
  });

  it("works through the whole named UTC day, refused from the next day", () => {
    ENV.USAM_BREAK_GLASS_UNTIL = "2027-01-31";
    expect(breakGlassRetired(new Date("2027-01-31T23:59:59.999Z")).retired).toBe(false);
    expect(breakGlassRetired(new Date("2027-02-01T00:00:00.000Z")).retired).toBe(true);
  });

  it("a value that is not a real date counts as retired", () => {
    for (const bad of ["2027-02-30", "31-01-2027", "soon", "2027-1-5"]) {
      ENV.USAM_BREAK_GLASS_UNTIL = bad;
      expect(breakGlassRetired(new Date("2026-12-15T00:00:00Z")), bad).toEqual({ retired: true, until: bad });
    }
  });
});

describe("the token on an admin route", () => {
  it("unset: the token still works (no change for today's deploy)", async () => {
    expect((await get({ "x-admin-token": TOKEN })).status).toBe(200);
  });

  it("date in the future: the token still works", async () => {
    ENV.USAM_BREAK_GLASS_UNTIL = day(30);
    expect((await get({ "x-admin-token": TOKEN })).status).toBe(200);
  });

  it("date passed: the right token is refused with 403 and the denial is logged", async () => {
    ENV.USAM_BREAK_GLASS_UNTIL = day(-2);
    ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
    const res = await get({ "x-admin-token": TOKEN });
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("forbidden");
    expect(body.error.message).toContain("retired");
    const denied = (store.tables.admin_audit as Array<{ result: string; afterJson: string | null }>).filter((a) => a.result === "denied");
    expect(denied.some((a) => (a.afterJson ?? "").includes("token_retired"))).toBe(true);
  });

  it("date passed and no credentials: 401 asking to sign in", async () => {
    ENV.USAM_BREAK_GLASS_UNTIL = day(-2);
    const res = await get({});
    expect(res.status).toBe(401);
  });
});
