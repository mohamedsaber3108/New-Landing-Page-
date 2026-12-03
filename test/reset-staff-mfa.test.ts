// L-A1d: scripts/reset-staff-mfa.mjs on a real SQLite with migrations
// 0005-0007: one transaction clears MFA, backup codes and sessions and appends
// a verifiable server_cli audit entry without the e-mail; all or nothing.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import * as chain from "../scripts/audit-chain.mjs";
import { scrubText } from "@/lib/api/audit";
import { findStaff, resetStaffMfa, scrubReason } from "../scripts/reset-staff-mfa.mjs";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
const KEY = "r".repeat(40); // test-only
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
  add.run("lost.phone@example.test", "Lost Phone", "admin", "h", now, 3, "enc-secret", now, 12345, now);
  add.run("other@example.test", "Other", "admin", "h", now, 0, "enc-other", now, 7, null);
  const code = db.prepare("INSERT INTO staff_backup_codes (user_id, code_hash, created_at) VALUES (?,?,?)");
  for (let i = 0; i < 10; i++) code.run(1, `c${i}`, now);
  code.run(2, "keep", now);
  const sess = db.prepare("INSERT INTO staff_sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?)");
  sess.run("s1", 1, now, now, now);
  sess.run("s2", 1, now, now, now);
  sess.run("s3", 2, now, now, now);
});

describe("reset-staff-mfa (L-A1d)", () => {
  it("clears MFA, backup codes and sessions for that person only, with one verifiable audit entry", () => {
    const r = resetStaffMfa(db, { email: "lost.phone@example.test", reason: "lost phone, identity checked by call" }, KEY);
    expect(r).toEqual({ id: 1, backupCodes: 10, sessions: 2 });
    expect(one("SELECT mfa_secret_enc, mfa_enabled_at, mfa_last_step, failed_count, locked_until FROM staff_users WHERE id = 1")).toEqual({
      mfa_secret_enc: null, mfa_enabled_at: null, mfa_last_step: 0, failed_count: 0, locked_until: null,
    });
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes WHERE user_id = 1").n).toBe(0);
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 1").n).toBe(0);
    // The other account is untouched.
    expect(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 2").mfa_secret_enc).toBe("enc-other");
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes WHERE user_id = 2").n).toBe(1);
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 2").n).toBe(1);
    const rows = audit();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actor_type: "server_cli", action: "staff:mfa-reset", target_type: "staff_user", target_id: "1", result: "success", reason: "lost phone, identity checked by call" });
    expect(JSON.parse(String(rows[0].before_json))).toEqual({ mfa: "on", backupCodes: 10, sessions: 2 });
    expect(JSON.stringify(rows)).not.toMatch(/lost\.phone|Lost Phone|enc-secret|@/);
    expect(chain.verifyRows(KEY, rows)).toMatchObject({ ok: true, rows: 1 });
  });

  it("unknown e-mail or no reason: nothing changes and no audit row", () => {
    expect(() => resetStaffMfa(db, { email: "nobody@example.test", reason: "a valid reason" }, KEY)).toThrow(/No staff account/);
    expect(() => resetStaffMfa(db, { email: "lost.phone@example.test", reason: " " }, KEY)).toThrow(/reason/);
    expect(audit()).toHaveLength(0);
    expect(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc).toBe("enc-secret");
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes WHERE user_id = 1").n).toBe(10);
  });

  it("if the audit row cannot be written, the reset is rolled back", () => {
    // A trigger makes every audit insert fail, as a broken log would.
    db.exec("CREATE TRIGGER audit_down BEFORE INSERT ON admin_audit BEGIN SELECT RAISE(ABORT, 'audit down'); END");
    expect(() => resetStaffMfa(db, { email: "lost.phone@example.test", reason: "lost phone" }, KEY)).toThrow(/audit down/);
    expect(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc).toBe("enc-secret");
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = 1").n).toBe(2);
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes WHERE user_id = 1").n).toBe(10);
  });

  it("the reason is scrubbed like the app's audit text (no e-mail or phone)", () => {
    resetStaffMfa(db, { email: "lost.phone@example.test", reason: "asked by boss@example.org, call +20 100 123 4567" }, KEY);
    const reasonText = String(audit()[0].reason);
    expect(reasonText).toBe(scrubText("asked by boss@example.org, call +20 100 123 4567"));
    expect(reasonText).not.toMatch(/boss|example\.org|4567/);
    for (const sample of ["on 2026-12-02 by phone", "x a@b.co y", "call 0100 123 4567 now", "😀".repeat(250)]) expect(scrubReason(sample)).toBe(scrubText(sample));
  });

  it("a wrong audit key never extends the chain: nothing changes", () => {
    resetStaffMfa(db, { email: "other@example.test", reason: "first reset, right key" }, KEY);
    expect(() => resetStaffMfa(db, { email: "lost.phone@example.test", reason: "second reset, wrong key" }, "w".repeat(40))).toThrow(/does not verify/);
    expect(audit()).toHaveLength(1);
    expect(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc).toBe("enc-secret");
  });

  it("the confirm step names the person (id, name, role) and an unknown e-mail finds no one", () => {
    expect(findStaff(db, "lost.phone@example.test")).toMatchObject({ id: 1, display_name: "Lost Phone", role: "admin" });
    expect(findStaff(db, "nobody@example.test")).toBeNull();
  });

  it("no audit key: readKey refuses before anything is read", () => {
    const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
    const saved = ENV.USAM_AUDIT_HMAC_KEY;
    delete ENV.USAM_AUDIT_HMAC_KEY;
    try {
      expect(() => chain.readKey("/nonexistent/dev.vars")).toThrow(/USAM_AUDIT_HMAC_KEY is not set/);
    } finally {
      if (saved !== undefined) ENV.USAM_AUDIT_HMAC_KEY = saved;
    }
  });
});
