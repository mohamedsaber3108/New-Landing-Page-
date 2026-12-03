// O19-L14d on a real SQLite (node:sqlite + drizzle sqlite-proxy, no mocks):
// the invite batch and the set-up batch are atomic, and a token works once.
import { readdirSync, readFileSync } from "node:fs";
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

import * as setupRoute from "@/app/api/v1/admin/auth/setup/route";
import { consumeInvite, findOpenInvite, inviteStaff, newInviteToken } from "@/lib/api/admin-staff-invite";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { sha256Hex } from "@/lib/api/staff-session";
import * as chain from "../scripts/audit-chain.mjs";

const PASS = "a long enough passphrase"; // test-only
const NEW_HASH = "pbkdf2-sha256$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
const req = () => new Request("https://x.test/");
const input = { email: "new@x.test", displayName: "New", role: "admin" as const, reason: "test" };
const all = <T,>(q: string) => state.sqlite.prepare(q).all() as T[];
const one = <T,>(q: string) => state.sqlite.prepare(q).get() as T;
const audits = () => all<Record<string, unknown>>("SELECT * FROM admin_audit ORDER BY id");
const count = (t: string) => one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`).n;
const hashOf = (id: number) => one<{ password_hash: string }>(`SELECT password_hash FROM staff_users WHERE id = ${id}`).password_hash;
const usedAt = () => one<{ used_at: string | null }>("SELECT used_at FROM staff_invites").used_at;

async function made() {
  const token = newInviteToken();
  const tokenHash = await sha256Hex(token);
  const r = await inviteStaff(req(), "req_t", input, tokenHash);
  return { token, tokenHash, r };
}

beforeEach(() => {
  state.sqlite = new DatabaseSync(":memory:");
  const dir = path.resolve(__dirname, "../drizzle");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) state.sqlite.exec(stmt);
  }
  const addUser = state.sqlite.prepare("INSERT INTO staff_users (id, email, display_name, role, password_hash) VALUES (?, ?, ?, ?, 'h')");
  addUser.run(1, "u1@x.test", "U1", "super_admin");
  addUser.run(2, "u2@x.test", "U2", "admin");
  ENV.USAM_AUDIT_HMAC_KEY = KEY;
  ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
  resetRateLimits();
});
afterEach(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
});

describe("staff invite as one batch (real SQLite)", () => {
  it("writes the user, the hashed invite and one audit row that verifies, with no token anywhere", async () => {
    const { token, tokenHash, r } = await made();
    expect(r).toMatchObject({ ok: true, id: 3 });
    expect(one<{ email: string; role: string }>("SELECT email, role FROM staff_users WHERE id = 3")).toEqual({ email: "new@x.test", role: "admin" });
    expect(hashOf(3).startsWith("pbkdf2-sha256$")).toBe(true);
    const inv = one<{ user_id: number; token_hash: string; used_at: string | null; created_at: string; expires_at: string }>("SELECT * FROM staff_invites");
    expect(inv).toMatchObject({ user_id: 3, token_hash: tokenHash, used_at: null });
    expect(Date.parse(inv.expires_at) - Date.parse(inv.created_at)).toBe(72 * 3_600_000);
    expect(audits()).toHaveLength(1);
    expect(audits()[0]).toMatchObject({ action: "staff:manage", result: "success", target_id: "3" });
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 1 });
    expect(JSON.stringify([audits(), all("SELECT * FROM staff_invites")])).not.toContain(token);
  });

  it("a failing audit insert writes no user, no invite and no audit row", async () => {
    state.sqlite.exec("CREATE TRIGGER no_audit BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END");
    const { r } = await made();
    expect(r).toMatchObject({ ok: false, error: { code: "dependency_unavailable" } });
    expect(count("staff_users")).toBe(2);
    expect(count("staff_invites")).toBe(0);
    expect(count("admin_audit")).toBe(0);
  });

  it("a duplicate email (unique index) writes nothing", async () => {
    const token = newInviteToken();
    const r = await inviteStaff(req(), "req_t", { ...input, email: "u1@x.test" }, await sha256Hex(token));
    expect(r.ok).toBe(false);
    expect(count("staff_users")).toBe(2);
    expect(count("staff_invites")).toBe(0);
    expect(count("admin_audit")).toBe(0);
  });
});

describe("set-up link as one batch (real SQLite)", () => {
  it("consumes the token once: hash set, used_at set, one more audit row; a second use writes nothing", async () => {
    const { tokenHash } = await made();
    const found = await findOpenInvite(tokenHash);
    expect(found).toMatchObject({ ok: true, invite: { userId: 3 } });
    const invite = (found as { invite: { id: number; userId: number } }).invite;
    expect(await consumeInvite(req(), "req_t", invite, tokenHash, NEW_HASH)).toEqual({ ok: true, changed: true });
    expect(hashOf(3)).toBe(NEW_HASH);
    expect(usedAt()).toBeTruthy();
    expect(audits()).toHaveLength(2);
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 2 });
    expect(await consumeInvite(req(), "req_t", invite, tokenHash, "other")).toEqual({ ok: true, changed: false });
    expect(hashOf(3)).toBe(NEW_HASH);
    expect(audits()).toHaveLength(2);
    expect(await findOpenInvite(tokenHash)).toEqual({ ok: true, invite: null });
  });

  it("an expired token is refused and nothing is written", async () => {
    const { tokenHash } = await made();
    const invite = (await findOpenInvite(tokenHash) as { invite: { id: number; userId: number } }).invite;
    const before = hashOf(3);
    state.sqlite.exec(`UPDATE staff_invites SET expires_at = '${new Date(Date.now() - 1000).toISOString()}'`);
    expect(await findOpenInvite(tokenHash)).toEqual({ ok: true, invite: null });
    expect(await consumeInvite(req(), "req_t", invite, tokenHash, NEW_HASH)).toEqual({ ok: true, changed: false });
    expect(hashOf(3)).toBe(before);
    expect(usedAt()).toBeNull();
    expect(audits()).toHaveLength(1);
  });

  it("a disabled user is refused and nothing is written", async () => {
    const { tokenHash } = await made();
    const invite = (await findOpenInvite(tokenHash) as { invite: { id: number; userId: number } }).invite;
    const before = hashOf(3);
    state.sqlite.exec(`UPDATE staff_users SET disabled_at = '${new Date().toISOString()}' WHERE id = 3`);
    expect(await consumeInvite(req(), "req_t", invite, tokenHash, NEW_HASH)).toEqual({ ok: true, changed: false });
    expect(hashOf(3)).toBe(before);
    expect(usedAt()).toBeNull();
    expect(audits()).toHaveLength(1);
  });

  it("a failing audit insert rolls the hash and the used mark back", async () => {
    const { tokenHash } = await made();
    const invite = (await findOpenInvite(tokenHash) as { invite: { id: number; userId: number } }).invite;
    const before = hashOf(3);
    state.sqlite.exec("CREATE TRIGGER no_audit BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END");
    expect(await consumeInvite(req(), "req_t", invite, tokenHash, NEW_HASH)).toMatchObject({ ok: false, error: { code: "dependency_unavailable" } });
    expect(hashOf(3)).toBe(before);
    expect(usedAt()).toBeNull();
    expect(audits()).toHaveLength(1);
  });

  it("through the route: bad, used and expired tokens get the same answer", async () => {
    const { token } = await made();
    let n = 0;
    const post = (t: string) =>
      setupRoute.POST(new Request("https://x.test/api/v1/admin/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "https://x.test", "X-Real-IP": `10.66.0.${++n}` },
        body: JSON.stringify({ token: t, passphrase: PASS }),
      }));
    const shape = async (r: Response) => {
      const j = (await r.json()) as { error: { code: string; message: string } };
      return { status: r.status, code: j.error.code, message: j.error.message };
    };
    const bad = await shape(await post("z".repeat(43)));
    expect(bad.status).toBe(404);
    expect((await post(token)).status).toBe(200);
    expect(await shape(await post(token))).toEqual(bad); // used
    expect(hashOf(3).startsWith("pbkdf2-sha256$")).toBe(true);
    const second = await made2();
    state.sqlite.exec(`UPDATE staff_invites SET expires_at = '${new Date(Date.now() - 1000).toISOString()}' WHERE token_hash = '${await sha256Hex(second)}'`);
    expect(await shape(await post(second))).toEqual(bad); // expired
  });
});

async function made2() {
  const token = newInviteToken();
  const r = await inviteStaff(req(), "req_t", { ...input, email: "second@x.test" }, await sha256Hex(token));
  expect(r.ok).toBe(true);
  return token;
}
