// LM-TST-04, S-04 and S-05 through the real staff route on a real SQLite (node:sqlite +
// drizzle sqlite-proxy, no mocks): nobody changes their own role, and the last active
// Super Admin cannot be demoted or disabled. Same pattern as test/admin-staff-sql.test.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const KEY = "q".repeat(40); // test-only
const TOKEN = "t".repeat(48); // test-only
const ORIGIN = "https://x.test";
const ORIGINAL_ENV = { USAM_AUDIT_HMAC_KEY: ENV.USAM_AUDIT_HMAC_KEY, USAM_ADMIN_TOKEN: ENV.USAM_ADMIN_TOKEN };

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
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as staffRoute from "@/app/api/v1/admin/staff/route";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";

const FUTURE = new Date(Date.now() + 3_600_000).toISOString();
const NOW = new Date().toISOString();
const one = <T,>(sqlText: string) => state.sqlite.prepare(sqlText).get() as T;
const audits = () => state.sqlite.prepare("SELECT * FROM admin_audit ORDER BY id").all() as Record<string, unknown>[];
const roleOf = (id: number) => one<{ role: string }>(`SELECT role FROM staff_users WHERE id = ${id}`).role;
const disabledAt = (id: number) => one<{ disabled_at: string | null }>(`SELECT disabled_at FROM staff_users WHERE id = ${id}`).disabled_at;
const sessionEnd = (id: number) => one<{ expires_at: string }>(`SELECT expires_at FROM staff_sessions WHERE user_id = ${id}`).expires_at;
const cookieOf = (id: number) => `c${id}${"y".repeat(40)}`;

let ip = 0;
const patch = (body: unknown, o: { id?: number; token?: boolean } = {}) => {
  const headers: Record<string, string> = { "Content-Type": "application/json", origin: ORIGIN, "X-Real-IP": `10.96.${Math.floor(++ip / 250)}.${(ip % 250) + 1}` };
  if (o.id) headers.cookie = `${SESSION_COOKIE}=${cookieOf(o.id)}`;
  if (o.token) headers["x-admin-token"] = TOKEN;
  return staffRoute.PATCH(new Request(`${ORIGIN}/api/v1/admin/staff`, { method: "PATCH", headers, body: JSON.stringify(body) }));
};
const errorOf = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;
const REASON = "acceptance check";

beforeEach(async () => {
  resetRateLimits();
  state.sqlite = new DatabaseSync(":memory:");
  for (const f of ["0005_cool_bullseye.sql", "0006_ancient_rumiko_fujikawa.sql", "0007_tiresome_slyde.sql", "0014_staff_language.sql"]) {
    for (const stmt of readFileSync(path.resolve(__dirname, "../drizzle", f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) state.sqlite.exec(stmt);
  }
  const addUser = state.sqlite.prepare("INSERT INTO staff_users (id, email, display_name, role, password_hash, mfa_enabled_at) VALUES (?, ?, ?, ?, 'h', ?)");
  const addSession = state.sqlite.prepare("INSERT INTO staff_sessions (id, user_id, created_at, last_seen_at, expires_at, stage, mfa_verified_at) VALUES (?, ?, ?, ?, ?, 'full', ?)");
  // 1 and 2 are Super Admins, 3 an Admin, 4 a Lead Inbox Agent; every session has a fresh MFA check.
  for (const [id, role] of [[1, "super_admin"], [2, "super_admin"], [3, "admin"], [4, "lead_inbox_agent"]] as const) {
    addUser.run(id, `u${id}@x.test`, `U${id}`, role, NOW);
    addSession.run(await sha256Hex(cookieOf(id)), id, NOW, NOW, FUTURE, NOW);
  }
  ENV.USAM_AUDIT_HMAC_KEY = KEY;
  delete ENV.USAM_ADMIN_TOKEN;
});
afterEach(() => {
  // Put back what the environment had before this file ran.
  for (const [k, v] of Object.entries(ORIGINAL_ENV)) {
    if (v === undefined) delete ENV[k];
    else ENV[k] = v;
  }
});

describe("S-04 self-escalation (real SQLite)", () => {
  it("S-04: a Super Admin cannot change their own role or disable their own account (409, nothing written)", async () => {
    const own = await patch({ id: 1, action: "set_role", role: "admin", reason: REASON }, { id: 1 });
    expect(own.status).toBe(409);
    expect(await errorOf(own)).toBe("conflict");
    const self = await patch({ id: 1, action: "disable", reason: REASON }, { id: 1 });
    expect(self.status).toBe(409);
    expect(roleOf(1)).toBe("super_admin");
    expect(disabledAt(1)).toBeNull();
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(audits()).toHaveLength(0);
  });

  it("S-04: an Admin and a Lead Inbox Agent get 403 when they raise their own role; nothing changes", async () => {
    for (const id of [3, 4]) {
      const res = await patch({ id, action: "set_role", role: "super_admin", reason: REASON }, { id });
      expect(res.status).toBe(403);
    }
    expect(roleOf(3)).toBe("admin");
    expect(roleOf(4)).toBe("lead_inbox_agent");
    // Every denied try is audited by design (lib/api/admin-auth.ts, L-A2): two rows, both "denied",
    // and no allowed role change.
    const rows = audits();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.result === "denied")).toBe(true);
  });
});

describe("S-05 last owner (real SQLite)", () => {
  it("S-05: demoting the second-to-last Super Admin works, demoting the last one is refused (409)", async () => {
    ENV.USAM_ADMIN_TOKEN = TOKEN;
    const first = await patch({ id: 2, action: "set_role", role: "admin", reason: REASON }, { id: 1 });
    expect(first.status).toBe(200);
    expect(roleOf(2)).toBe("admin");
    expect(audits()).toHaveLength(1);
    const last = await patch({ id: 1, action: "set_role", role: "admin", reason: REASON }, { token: true });
    expect(last.status).toBe(409);
    expect(await errorOf(last)).toBe("conflict");
    expect(roleOf(1)).toBe("super_admin");
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(audits()).toHaveLength(1); // the refused try wrote no change row
  });

  it("S-05: disabling the second-to-last Super Admin works, disabling the last one is refused (409)", async () => {
    ENV.USAM_ADMIN_TOKEN = TOKEN;
    const first = await patch({ id: 2, action: "disable", reason: REASON }, { id: 1 });
    expect(first.status).toBe(200);
    expect(disabledAt(2)).toBeTruthy();
    expect(Date.parse(sessionEnd(2))).toBeLessThanOrEqual(Date.now());
    const last = await patch({ id: 1, action: "disable", reason: REASON }, { token: true });
    expect(last.status).toBe(409);
    expect(await errorOf(last)).toBe("conflict");
    expect(disabledAt(1)).toBeNull();
    expect(sessionEnd(1)).toBe(FUTURE);
    expect(audits()).toHaveLength(1);
  });
});
