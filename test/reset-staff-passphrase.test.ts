// scripts/reset-staff-passphrase.mjs on a real SQLite with migrations 0005-0007:
// one transaction stores a new passphrase hash, clears failed tries and the lock, ends the
// person's sessions, keeps MFA, and appends a verifiable server_cli audit entry with no
// e-mail, passphrase or hash; all or nothing.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import * as chain from "../scripts/audit-chain.mjs";
import { CLI_ACTIONS } from "@/lib/api/audit";
import { adminCopy } from "@/lib/admin/copy";
import { hashPassphrase } from "../scripts/create-staff.mjs";
import { resetStaffPassphrase } from "../scripts/reset-staff-passphrase.mjs";
import { verifyPassphrase } from "@/lib/api/staff-password";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
const KEY = "r".repeat(40); // test-only
const NEW_PASSPHRASE = "a brand new test passphrase"; // test-only
let db: DatabaseSyncType;

const audit = () => db.prepare("SELECT * FROM admin_audit ORDER BY id").all() as Record<string, unknown>[];
const one = (sqlText: string, ...p: unknown[]) => db.prepare(sqlText).get(...(p as never[])) as Record<string, unknown>;

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const file of ["0005_cool_bullseye.sql", "0006_ancient_rumiko_fujikawa.sql", "0007_tiresome_slyde.sql"]) {
    const sqlText = readFileSync(path.resolve(__dirname, `../drizzle/${file}`), "utf8");
    for (const stmt of sqlText.split("--> statement-breakpoint")) if (stmt.trim()) db.exec(stmt);
  }
  const now = new Date().toISOString();
  const add = db.prepare("INSERT INTO staff_users (email, display_name, role, password_hash, created_at, failed_count, mfa_secret_enc, mfa_enabled_at, mfa_last_step, locked_until) VALUES (?,?,?,?,?,?,?,?,?,?)");
  add.run("forgot@example.test", "Forgot It", "super_admin", "old-hash-1", now, 5, "enc-secret", now, 12345, now);
  add.run("other@example.test", "Other", "admin", "old-hash-2", now, 1, "enc-other", now, 7, null);
  const sess = db.prepare("INSERT INTO staff_sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?)");
  sess.run("s1", 1, now, now, now);
  sess.run("s2", 1, now, now, now);
  sess.run("s3", 2, now, now, now);
});

describe("reset-staff-passphrase", () => {
  it("sets the new passphrase, clears the lock, ends sessions, keeps MFA, touches nobody else, and audits once", async () => {
    const hash = await hashPassphrase(NEW_PASSPHRASE, 1000);
    const r = resetStaffPassphrase(db, { email: "forgot@example.test", hash, reason: "forgot passphrase, identity checked by call" }, KEY);
    expect(r).toEqual({ id: 1, sessions: 2 });
    const row = one("SELECT password_hash, failed_count, locked_until, mfa_secret_enc, mfa_enabled_at, mfa_last_step FROM staff_users WHERE id = 1");
    expect(row).toMatchObject({ password_hash: hash, failed_count: 0, locked_until: null, mfa_secret_enc: "enc-secret", mfa_last_step: 12345 });
    expect(row.mfa_enabled_at).toBeTruthy();
    expect(await verifyPassphrase(NEW_PASSPHRASE, String(row.password_hash))).toBe(true);
    expect(await verifyPassphrase("not the passphrase", String(row.password_hash))).toBe(false);
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 1").n).toBe(0);
    // The other account is untouched.
    expect(one("SELECT password_hash, failed_count FROM staff_users WHERE id = 2")).toEqual({ password_hash: "old-hash-2", failed_count: 1 });
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 2").n).toBe(1);
    const rows = audit();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actor_type: "server_cli", action: "staff:passphrase-reset", target_type: "staff_user", target_id: "1", result: "success" });
    const text = JSON.stringify(rows);
    expect(text).not.toMatch(/forgot@|Forgot It|@|pbkdf2|brand new/);
    expect(chain.verifyRows(KEY, rows)).toMatchObject({ ok: true, rows: 1 });
  });

  it("unknown e-mail, no reason or a bad hash: nothing changes and no audit row", async () => {
    const hash = await hashPassphrase(NEW_PASSPHRASE, 1000);
    expect(() => resetStaffPassphrase(db, { email: "nobody@example.test", hash, reason: "a valid reason" }, KEY)).toThrow(/No staff account/);
    expect(() => resetStaffPassphrase(db, { email: "forgot@example.test", hash, reason: " " }, KEY)).toThrow(/reason/);
    expect(() => resetStaffPassphrase(db, { email: "forgot@example.test", hash: NEW_PASSPHRASE, reason: "a valid reason" }, KEY)).toThrow(/hash/);
    expect(audit()).toHaveLength(0);
    expect(one("SELECT password_hash, failed_count FROM staff_users WHERE id = 1")).toEqual({ password_hash: "old-hash-1", failed_count: 5 });
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 1").n).toBe(2);
  });

  it("a wrong audit key changes nothing (the newest audit row must verify first)", async () => {
    const hash = await hashPassphrase(NEW_PASSPHRASE, 1000);
    resetStaffPassphrase(db, { email: "forgot@example.test", hash, reason: "first reset, checked" }, KEY);
    expect(() => resetStaffPassphrase(db, { email: "other@example.test", hash, reason: "second reset, checked" }, "w".repeat(40))).toThrow(/does not verify/);
    expect(one("SELECT password_hash FROM staff_users WHERE id = 2").password_hash).toBe("old-hash-2");
    expect(audit()).toHaveLength(1);
  });

  it("if the audit row cannot be written, the reset is rolled back", async () => {
    const hash = await hashPassphrase(NEW_PASSPHRASE, 1000);
    db.exec("CREATE TRIGGER audit_down BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END");
    expect(() => resetStaffPassphrase(db, { email: "forgot@example.test", hash, reason: "forgot passphrase" }, KEY)).toThrow(/audit down/);
    expect(one("SELECT password_hash, failed_count FROM staff_users WHERE id = 1")).toEqual({ password_hash: "old-hash-1", failed_count: 5 });
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 1").n).toBe(2);
  });

  it("the action is in the fixed list and has a label in both languages", () => {
    expect(CLI_ACTIONS).toContain("staff:passphrase-reset");
    for (const l of ["en", "ar"] as const) expect(adminCopy[l].audit.actions["staff:passphrase-reset"], l).toBeTruthy();
  });
});
