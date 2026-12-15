// R14a: site switches. Public read never fails (defaults); a Super Admin change is
// audited first (switch, before, after, reason); only listed keys; Admin cannot change.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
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

import * as adminFlags from "@/app/api/v1/admin/flags/route";
import * as publicFlags from "@/app/api/v1/flags/route";
import { flagValue } from "@/components/pwa-install";
import { FLAGS, FLAG_KEYS, defaultFlags } from "@/lib/flags";
import { roleHas, STEP_UP_PERMISSIONS } from "@/lib/api/staff-permissions";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.91.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" });
const patch = (body: unknown) => adminFlags.PATCH(new Request("https://x.test/api/v1/admin/flags", { method: "PATCH", headers: headers(), body: JSON.stringify(body) }));
const publicGet = async () => ((await (await publicFlags.GET()).json()) as { data: { flags: Record<string, boolean> } }).data.flags;
const audit = () => store.tables.admin_audit as Array<{ action: string; result: string; targetId: string | null; beforeJson: string | null; afterJson: string | null; reason: string | null }>;

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], site_flags: [] };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("public GET /api/v1/flags", () => {
  it("no rows: the built-in defaults, cached 60 s, booleans only", async () => {
    const res = await publicFlags.GET();
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    const flags = ((await res.json()) as { data: { flags: Record<string, unknown> } }).data.flags;
    expect(flags).toEqual(defaultFlags());
    expect(Object.values(flags).every((v) => typeof v === "boolean")).toBe(true);
  });

  it("a broken store still answers with the defaults", async () => {
    const saved = store.tables.site_flags;
    delete (store.tables as Record<string, unknown>).site_flags;
    const spy = vi.spyOn(store, "select").mockImplementation(() => { throw new Error("no such table: site_flags"); });
    expect(await publicGet()).toEqual(defaultFlags());
    spy.mockRestore();
    store.tables.site_flags = saved;
  });
});

describe("admin /api/v1/admin/flags", () => {
  it("turns a switch off: audited first with reason, public read follows", async () => {
    const res = await patch({ key: "pwa_install", enabled: false, reason: "install prompt issue on iOS" });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(await publicGet()).toMatchObject({ pwa_install: false });
    const rows = audit().filter((a) => a.action === "flags:manage");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", targetId: "pwa_install", reason: "install prompt issue on iOS" });
    expect(JSON.parse(rows[0].beforeJson!)).toEqual({ enabled: true, stored: false });
    expect(JSON.parse(rows[0].afterJson!)).toEqual({ enabled: false });
    const list = ((await (await adminFlags.GET(new Request("https://x.test/api/v1/admin/flags", { headers: headers() }))).json()) as { data: { flags: Array<{ key: string; stored: boolean; updatedBy: string | null }> } }).data.flags;
    expect(list.find((f) => f.key === "pwa_install")).toMatchObject({ stored: true, updatedBy: "break_glass" });
  });

  it("same value again: no change and no entry; then back on is audited", async () => {
    await patch({ key: "pwa_install", enabled: false, reason: "first change" });
    const again = await patch({ key: "pwa_install", enabled: false, reason: "same again" });
    expect(((await again.json()) as { data: { changed: boolean } }).data.changed).toBe(false);
    await patch({ key: "pwa_install", enabled: true, reason: "fixed now" });
    expect(audit().filter((a) => a.action === "flags:manage")).toHaveLength(2);
    expect(await publicGet()).toMatchObject({ pwa_install: true });
  });

  it("unknown key, missing reason, bad value: 422; nothing stored", async () => {
    expect((await patch({ key: "downloads", enabled: false, reason: "not a switch" })).status).toBe(422);
    expect((await patch({ key: "pwa_install", enabled: false })).status).toBe(422);
    expect((await patch({ key: "pwa_install", enabled: "no", reason: "bad value" })).status).toBe(422);
    expect(store.tables.site_flags).toHaveLength(0);
  });

  it("no audit key: refused before acting", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect((await patch({ key: "pwa_install", enabled: false, reason: "no audit key" })).status).toBe(503);
    expect(store.tables.site_flags).toHaveLength(0);
  });

  it("Super Admin only, with step-up to change", () => {
    expect(roleHas("super_admin", "flags:manage")).toBe(true);
    expect(roleHas("admin", "flags:view")).toBe(false);
    expect(roleHas("admin", "flags:manage")).toBe(false);
    expect(roleHas("lead_inbox_agent", "flags:view")).toBe(false);
    expect(STEP_UP_PERMISSIONS).toContain("flags:manage");
  });
});

describe("switch list, client helper, migration", () => {
  it("every switch has labels in both languages; flagValue falls back to the default", () => {
    for (const k of FLAG_KEYS) {
      expect(FLAGS[k].label.en && FLAGS[k].label.ar && FLAGS[k].help.en && FLAGS[k].help.ar).toBeTruthy();
    }
    expect(flagValue({ pwa_install: false }, "pwa_install")).toBe(false);
    expect(flagValue({ pwa_install: "no" }, "pwa_install")).toBe(FLAGS.pwa_install.default);
    expect(flagValue(undefined, "pwa_install")).toBe(FLAGS.pwa_install.default);
  });

  it("migration 0012 creates the table with a unique key; the down file removes it", () => {
    const up = readFileSync(path.resolve(__dirname, "../drizzle/0012_site_flags.sql"), "utf8");
    expect(up).toContain("CREATE TABLE `site_flags`");
    expect(up).toContain("CREATE UNIQUE INDEX `site_flags_key_uq`");
    const down = readFileSync(path.resolve(__dirname, "../drizzle/down/0012_site_flags.down.sql"), "utf8");
    expect(down).toContain("DROP TABLE IF EXISTS `site_flags`");
  });
});
