// PR #56 judge fix on a real SQLite (node:sqlite + drizzle sqlite-proxy, no mocks):
// the last-Super-Admin guard, the session end and the audit row are ONE batch.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const KEY = "q".repeat(40); // test-only

const state: { sqlite: DatabaseSyncType } = { sqlite: new DatabaseSync(":memory:") };
function exec(sqlText: string, params: unknown[], method: string) {
  const st = state.sqlite.prepare(sqlText);
  if (method === "run") {
    st.run(...(params as never[]));
    return { rows: [] as unknown[] };
  }
  const rows = st.all(...(params as never[])).map((r) => Object.values(r as object));
  return { rows: method === "get" ? (rows[0] ?? []) : rows };
}
const db = drizzle(
  async (sqlText, params, method) => exec(sqlText, params, method),
  // D1 runs a batch as one transaction: the same here.
  async (queries) => {
    state.sqlite.exec("BEGIN");
    try {
      const out = queries.map((q) => exec(q.sql, q.params, q.method));
      state.sqlite.exec("COMMIT");
      return out;
    } catch (e) {
      state.sqlite.exec("ROLLBACK");
      throw e;
    }
  },
  { schema },
);
vi.mock("@/db", () => ({ getDb: () => db }));

import { setStaffDisabled, setStaffRole } from "@/lib/api/admin-staff";
import type { StaffRole } from "@/lib/api/staff-permissions";
import * as chain from "../scripts/audit-chain.mjs";

const FUTURE = new Date(Date.now() + 3_600_000).toISOString();
const NOW = new Date().toISOString();
const one = <T,>(sqlText: string) => state.sqlite.prepare(sqlText).get() as T;
const audits = () => state.sqlite.prepare("SELECT * FROM admin_audit ORDER BY id").all() as Record<string, unknown>[];
const entry = (id: number, disable: boolean) => ({
  action: "staff:manage" as const, targetType: "staff_user", targetId: id,
  before: { status: disable ? "active" : "disabled" }, after: { status: disable ? "disabled" : "active" }, reason: "test",
});
const run = (id: number, disable: boolean) => setStaffDisabled(new Request("https://x.test/"), "req_t", id, disable, entry(id, disable));
const user = (id: number) => one<{ disabled_at: string | null; failed_count: number; locked_until: string | null }>(`SELECT disabled_at, failed_count, locked_until FROM staff_users WHERE id = ${id}`);
const sessionEnd = (id: number) => one<{ expires_at: string }>(`SELECT expires_at FROM staff_sessions WHERE user_id = ${id}`).expires_at;

beforeEach(() => {
  state.sqlite = new DatabaseSync(":memory:");
  for (const f of ["0005_cool_bullseye.sql", "0006_ancient_rumiko_fujikawa.sql", "0007_tiresome_slyde.sql", "0014_staff_language.sql"]) {
    for (const stmt of readFileSync(path.resolve(__dirname, "../drizzle", f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) state.sqlite.exec(stmt);
  }
  const addUser = state.sqlite.prepare("INSERT INTO staff_users (id, email, display_name, role, password_hash) VALUES (?, ?, ?, ?, 'h')");
  const addSession = state.sqlite.prepare("INSERT INTO staff_sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)");
  for (const [id, role] of [[1, "super_admin"], [2, "super_admin"], [3, "admin"]] as const) {
    addUser.run(id, `u${id}@x.test`, `U${id}`, role);
    addSession.run(`s${id}`, id, NOW, NOW, FUTURE);
  }
  ENV.USAM_AUDIT_HMAC_KEY = KEY;
});
afterEach(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
});

describe("staff disable / restore as one guarded batch (real SQLite)", () => {
  it("disable sets disabled_at, ends that user's sessions only, and writes one audit row that verifies", async () => {
    expect(await run(3, true)).toEqual({ ok: true, changed: true });
    expect(user(3).disabled_at).toBeTruthy();
    expect(Date.parse(sessionEnd(3))).toBeLessThanOrEqual(Date.now());
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(audits()).toHaveLength(1);
    expect(audits()[0]).toMatchObject({ action: "staff:manage", result: "success", target_id: "3" });
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 1 });
  });

  it("the last active Super Admin is refused: no user change, no session change, no audit row", async () => {
    expect(await run(2, true)).toEqual({ ok: true, changed: true });
    expect(audits()).toHaveLength(1);
    expect(await run(1, true)).toEqual({ ok: true, changed: false });
    expect(user(1).disabled_at).toBeNull();
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(audits()).toHaveLength(1);
  });

  it("a failing audit insert rolls the user and session writes back", async () => {
    state.sqlite.exec("CREATE TRIGGER no_audit BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END");
    const r = await run(3, true);
    expect(r).toMatchObject({ ok: false, error: { code: "dependency_unavailable" } });
    expect(user(3).disabled_at).toBeNull();
    expect(sessionEnd(3)).toBe(FUTURE);
    expect(audits()).toHaveLength(0);
  });

  it("restore clears disabled_at, failed_count and locked_until, and writes one audit row", async () => {
    state.sqlite.exec(`UPDATE staff_users SET disabled_at = '${NOW}', failed_count = 7, locked_until = '${FUTURE}' WHERE id = 3`);
    expect(await run(3, false)).toEqual({ ok: true, changed: true });
    expect(user(3)).toEqual({ disabled_at: null, failed_count: 0, locked_until: null });
    expect(audits()).toHaveLength(1);
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 1 });
  });
});

describe("restore guard (real SQLite)", () => {
  it("a second restore changes nothing and writes no second audit row", async () => {
    state.sqlite.exec(`UPDATE staff_users SET disabled_at = '${NOW}', failed_count = 7 WHERE id = 3`);
    expect(await run(3, false)).toEqual({ ok: true, changed: true });
    expect(await run(3, false)).toEqual({ ok: true, changed: false });
    expect(audits()).toHaveLength(1);
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 1 });
  });

  it("restoring a user who is not disabled writes nothing", async () => {
    expect(await run(1, false)).toEqual({ ok: true, changed: false });
    expect(audits()).toHaveLength(0);
  });
});

// ---- O19-L14c: change a role ------------------------------------------------
const roleOf = (id: number) => one<{ role: string }>(`SELECT role FROM staff_users WHERE id = ${id}`)?.role;
const setRole = (id: number, role: StaffRole) =>
  setStaffRole(new Request("https://x.test/"), "req_t", id, role, {
    action: "staff:manage" as const, targetType: "staff_user", targetId: id,
    before: { role: roleOf(id) }, after: { role }, reason: "test",
  });

describe("staff role change as one guarded batch (real SQLite)", () => {
  it("changes the role, ends only that user's sessions, and writes one audit row that verifies", async () => {
    expect(await setRole(3, "lead_inbox_agent")).toEqual({ ok: true, changed: true });
    expect(roleOf(3)).toBe("lead_inbox_agent");
    expect(Date.parse(sessionEnd(3))).toBeLessThanOrEqual(Date.now());
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(sessionEnd(2)).toBe(FUTURE);
    expect(audits()).toHaveLength(1);
    expect(audits()[0]).toMatchObject({ action: "staff:manage", result: "success", target_id: "3" });
    expect(JSON.parse(String(audits()[0].before_json))).toEqual({ role: "admin" });
    expect(JSON.parse(String(audits()[0].after_json))).toEqual({ role: "lead_inbox_agent" });
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 1 });
  });

  it("the last active Super Admin is refused: no role, session or audit change", async () => {
    expect(await setRole(2, "admin")).toEqual({ ok: true, changed: true });
    expect(audits()).toHaveLength(1);
    expect(await setRole(1, "admin")).toEqual({ ok: true, changed: false });
    expect(roleOf(1)).toBe("super_admin");
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(audits()).toHaveLength(1);
  });

  it("a disabled other Super Admin does not count as active", async () => {
    state.sqlite.exec(`UPDATE staff_users SET disabled_at = '${NOW}' WHERE id = 2`);
    expect(await setRole(1, "admin")).toEqual({ ok: true, changed: false });
    expect(roleOf(1)).toBe("super_admin");
    expect(audits()).toHaveLength(0);
  });

  it("the same role and an unknown user change nothing and write no audit row", async () => {
    expect(await setRole(3, "admin")).toEqual({ ok: true, changed: false });
    expect(await setRole(99, "admin")).toEqual({ ok: true, changed: false });
    expect(sessionEnd(3)).toBe(FUTURE);
    expect(audits()).toHaveLength(0);
  });

  it("a stale before-role is refused with nothing written", async () => {
    const r = await setStaffRole(new Request("https://x.test/"), "req_t", 3, "lead_inbox_agent", {
      action: "staff:manage" as const, targetType: "staff_user", targetId: 3,
      before: { role: "super_admin" }, after: { role: "lead_inbox_agent" }, reason: "test",
    });
    expect(r).toEqual({ ok: true, changed: false });
    expect(roleOf(3)).toBe("admin");
    expect(sessionEnd(3)).toBe(FUTURE);
    expect(audits()).toHaveLength(0);
  });

  it("promotes an Admin to Super Admin with one audit row", async () => {
    expect(await setRole(3, "super_admin")).toEqual({ ok: true, changed: true });
    expect(roleOf(3)).toBe("super_admin");
    expect(audits()).toHaveLength(1);
  });

  it("a failing audit insert rolls the role and session writes back", async () => {
    state.sqlite.exec("CREATE TRIGGER no_audit BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END");
    const r = await setRole(3, "lead_inbox_agent");
    expect(r).toMatchObject({ ok: false, error: { code: "dependency_unavailable" } });
    expect(roleOf(3)).toBe("admin");
    expect(sessionEnd(3)).toBe(FUTURE);
    expect(audits()).toHaveLength(0);
  });
});
