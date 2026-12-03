// O19-L14e on a real SQLite (node:sqlite + drizzle sqlite-proxy, no mocks): the re-issue
// batch is atomic and guarded; a failing audit writes nothing; refused set-up tries are
// audited without the token and never change the reply.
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
import { consumeInvite, findOpenInvite, inviteStaff, newInviteToken, readInviteState, reissueInvite } from "@/lib/api/admin-staff-invite";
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
const invites = () => all<Record<string, unknown>>("SELECT * FROM staff_invites ORDER BY id");
const count = (t: string) => one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`).n;
const NO_AUDIT = "CREATE TRIGGER no_audit BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END";

async function made() {
  const token = newInviteToken();
  const r = await inviteStaff(req(), "req_t", input, await sha256Hex(token));
  expect(r).toMatchObject({ ok: true, id: 3 });
  return token;
}
async function again(reason = "lost link") {
  const token = newInviteToken();
  const r = await reissueInvite(req(), "req_r", 3, await sha256Hex(token), reason);
  return { token, r };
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

describe("re-issue as one guarded batch (real SQLite)", () => {
  it("ends the open invite, adds a hashed 72 h invite and one audit row that verifies", async () => {
    const oldToken = await made();
    expect(await readInviteState(3)).toEqual({ ok: true, state: "pending" });
    const { token, r } = await again();
    expect(r).toMatchObject({ ok: true, changed: true });
    const rows = invites();
    expect(rows).toHaveLength(2);
    expect(rows[0].used_at).toBeNull();
    expect(Date.parse(String(rows[0].expires_at))).toBeLessThan(Date.now());
    expect(rows[1]).toMatchObject({ user_id: 3, token_hash: await sha256Hex(token), used_at: null });
    expect(Date.parse(String(rows[1].expires_at)) - Date.parse(String(rows[1].created_at))).toBe(72 * 3_600_000);
    expect(audits()).toHaveLength(2);
    expect(audits()[1]).toMatchObject({ action: "staff:manage", result: "success", target_id: "3", after_json: '{"reissued":true}', reason: "lost link" });
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true, rows: 2 });
    expect(JSON.stringify([audits(), rows])).not.toContain(token);
    expect(JSON.stringify([audits(), rows])).not.toContain(oldToken);
    expect(await findOpenInvite(await sha256Hex(oldToken))).toEqual({ ok: true, invite: null });
    expect(await findOpenInvite(await sha256Hex(token))).toMatchObject({ ok: true, invite: { userId: 3 } });
    expect(await readInviteState(3)).toEqual({ ok: true, state: "pending" });
  });

  it("an already expired invite still gets a new link, and each re-issue ends the one before", async () => {
    await made();
    state.sqlite.exec(`UPDATE staff_invites SET expires_at = '${new Date(Date.now() - 5000).toISOString()}'`);
    const one1 = await again();
    const two = await again("second");
    expect(one1.r).toMatchObject({ changed: true });
    expect(two.r).toMatchObject({ changed: true });
    expect(invites()).toHaveLength(3);
    expect(await findOpenInvite(await sha256Hex(one1.token))).toEqual({ ok: true, invite: null });
    expect(await findOpenInvite(await sha256Hex(two.token))).toMatchObject({ ok: true });
    expect(audits()).toHaveLength(3);
  });

  it("a set-up account is refused and nothing is written", async () => {
    const token = await made();
    const tokenHash = await sha256Hex(token);
    const open = (await findOpenInvite(tokenHash) as { invite: { id: number; userId: number } }).invite;
    expect(await consumeInvite(req(), "req_t", open, tokenHash, NEW_HASH)).toEqual({ ok: true, changed: true });
    expect(await readInviteState(3)).toEqual({ ok: true, state: "active" });
    const { r } = await again();
    expect(r).toMatchObject({ ok: true, changed: false });
    expect(invites()).toHaveLength(1);
    expect(audits()).toHaveLength(2); // invite + set-up only
  });

  it("a disabled account and an account with no invite are refused and nothing is written", async () => {
    await made();
    state.sqlite.exec(`UPDATE staff_users SET disabled_at = '${new Date().toISOString()}' WHERE id = 3`);
    expect(await readInviteState(3)).toEqual({ ok: true, state: "disabled" });
    expect((await again()).r).toMatchObject({ ok: true, changed: false });
    const none = await reissueInvite(req(), "req_r", 2, await sha256Hex(newInviteToken()), "cli account");
    expect(none).toMatchObject({ ok: true, changed: false });
    expect(await readInviteState(2)).toEqual({ ok: true, state: "active" });
    expect(await readInviteState(99)).toEqual({ ok: true, state: "missing" });
    expect(invites()).toHaveLength(1);
    expect(audits()).toHaveLength(1);
  });

  it("a failing audit insert rolls everything back: the old link stays open, no new invite", async () => {
    const oldToken = await made();
    state.sqlite.exec(NO_AUDIT);
    const { r } = await again();
    expect(r).toMatchObject({ ok: false, error: { code: "dependency_unavailable" } });
    expect(invites()).toHaveLength(1);
    expect(Date.parse(String(invites()[0].expires_at))).toBeGreaterThan(Date.now());
    expect(audits()).toHaveLength(1);
    expect(await findOpenInvite(await sha256Hex(oldToken))).toMatchObject({ ok: true, invite: { userId: 3 } });
  });
});

describe("refused set-up tries (real SQLite)", () => {
  let n = 0;
  const post = (t: string) =>
    setupRoute.POST(new Request("https://x.test/api/v1/admin/auth/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: "https://x.test", "X-Real-IP": `10.44.0.${++n}` },
      body: JSON.stringify({ token: t, passphrase: PASS }),
    }));
  const shape = async (r: Response) => {
    const j = (await r.json()) as { error: { code: string; message: string } };
    return { status: r.status, code: j.error.code, message: j.error.message };
  };

  it("bad, ended and used tokens each write one denied row; the chain verifies; no token anywhere", async () => {
    const oldToken = await made();
    const bad = await shape(await post("z".repeat(43)));
    expect(bad.status).toBe(404);
    const { token } = await again(); // the old link has ended
    expect(await shape(await post(oldToken))).toEqual(bad);
    expect((await post(token)).status).toBe(200);
    expect(await shape(await post(token))).toEqual(bad); // used
    const denied = audits().filter((a) => a.action === "auth:setup" && a.result === "denied");
    expect(denied).toHaveLength(3);
    for (const row of denied) expect(row).toMatchObject({ actor_type: "anonymous", actor_id: null, target_type: null, target_id: null, after_json: null });
    expect(chain.verifyRows(KEY, audits())).toMatchObject({ ok: true });
    const text = JSON.stringify([audits(), invites()]);
    for (const secret of [token, oldToken]) expect(text).not.toContain(secret);
    expect(JSON.stringify(denied)).not.toContain(await sha256Hex(token));
  });

  it("a failing audit write writes nothing and the reply is the same", async () => {
    await made();
    const bad = await shape(await post("z".repeat(43)));
    const rows = count("admin_audit");
    state.sqlite.exec(NO_AUDIT);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      expect(await shape(await post("y".repeat(43)))).toEqual(bad);
    } finally {
      warn.mockRestore();
    }
    expect(count("admin_audit")).toBe(rows);
  });
});
