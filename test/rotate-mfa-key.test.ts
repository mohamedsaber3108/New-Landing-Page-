// R15: scripts/rotate-mfa-key.mjs on a real SQLite with migrations 0005-0007.
// Secrets made by the app (lib/api/staff-mfa.ts encryptSecret) are re-encrypted
// so the app reads them with the NEW key and the same TOTP codes still work;
// backup codes go; one verifiable audit row; all or nothing.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as chain from "../scripts/audit-chain.mjs";
import { checkSecrets, decryptWith, encryptWith, readVar, rotateMfaKey } from "../scripts/rotate-mfa-key.mjs";
import { decryptSecret, encryptSecret, totp } from "@/lib/api/staff-mfa";
import { CLI_ACTIONS } from "@/lib/api/audit";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
const ENV = process.env as Record<string, string | undefined>;
const AUDIT = "r".repeat(40); // test-only
const OLD = "o".repeat(40); // test-only
const NEW = "n".repeat(40); // test-only
const SECRET_A = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const SECRET_B = "KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU";
let db: DatabaseSyncType;
const one = (q: string, ...p: unknown[]) => db.prepare(q).get(...(p as never[])) as Record<string, unknown>;

beforeEach(async () => {
  db = new DatabaseSync(":memory:");
  for (const file of ["0005_cool_bullseye.sql", "0006_ancient_rumiko_fujikawa.sql", "0007_tiresome_slyde.sql"]) {
    const sqlText = readFileSync(path.resolve(__dirname, `../drizzle/${file}`), "utf8");
    for (const stmt of sqlText.split("--> statement-breakpoint")) if (stmt.trim()) db.exec(stmt);
  }
  ENV.USAM_MFA_ENCRYPTION_KEY = OLD;
  const now = new Date().toISOString();
  const add = db.prepare("INSERT INTO staff_users (email, display_name, role, password_hash, created_at, failed_count, mfa_secret_enc, mfa_enabled_at, mfa_last_step) VALUES (?,?,?,?,?,?,?,?,?)");
  add.run("a@example.test", "A", "admin", "h", now, 0, await encryptSecret(SECRET_A, 1), now, 0);
  add.run("b@example.test", "B", "super_admin", "h", now, 0, await encryptSecret(SECRET_B, 2), now, 0);
  add.run("c@example.test", "C", "lead_inbox_agent", "h", now, 0, null, null, 0);
  const code = db.prepare("INSERT INTO staff_backup_codes (user_id, code_hash, created_at) VALUES (?,?,?)");
  for (let i = 0; i < 4; i++) code.run(1, `c${i}`, now);
  db.prepare("INSERT INTO staff_sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?)").run("s1", 1, now, now, now);
});
afterEach(() => {
  delete ENV.USAM_MFA_ENCRYPTION_KEY;
  delete ENV.ROTATE_TEST_VAR;
});

describe("rotate-mfa-key (R15)", () => {
  it("the tool's crypto matches the app's: it reads what encryptSecret wrote, and the app reads what the tool writes", async () => {
    const stored = one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc as string;
    expect(await decryptWith(OLD, stored, 1)).toBe(SECRET_A);
    const fromTool = await encryptWith(OLD, SECRET_A, 1);
    expect(await decryptSecret(fromTool, 1)).toBe(SECRET_A);
    await expect(decryptWith(OLD, stored, 2)).rejects.toThrow(); // bound to the staff id
  });

  it("re-encrypts every secret for the new key, keeps TOTP codes, deletes backup codes, keeps sessions, one verifiable audit row", async () => {
    const r = await rotateMfaKey(db, { oldKey: OLD, newKey: NEW, reason: "yearly key change" }, AUDIT);
    expect(r).toEqual({ secrets: 2, backupCodes: 4 });
    ENV.USAM_MFA_ENCRYPTION_KEY = NEW;
    const a = await decryptSecret(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc as string, 1);
    const b = await decryptSecret(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 2").mfa_secret_enc as string, 2);
    expect([a, b]).toEqual([SECRET_A, SECRET_B]);
    const t = Date.UTC(2026, 11, 15, 6, 0, 0);
    expect(await totp(a, t)).toBe(await totp(SECRET_A, t));
    ENV.USAM_MFA_ENCRYPTION_KEY = OLD;
    await expect(decryptSecret(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc as string, 1)).rejects.toThrow();
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes").n).toBe(0);
    expect(one("SELECT COUNT(*) AS n FROM staff_sessions").n).toBe(1);
    const rows = db.prepare("SELECT * FROM admin_audit ORDER BY id").all() as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actor_type: "server_cli", action: "staff:mfa-key-rotate", result: "success", reason: "yearly key change" });
    expect(JSON.parse(rows[0].before_json as string)).toEqual({ secrets: 2, backupCodes: 4 });
    expect(chain.verifyRows(AUDIT, rows as never).ok).toBe(true);
    const text = JSON.stringify(rows);
    for (const s of [OLD, NEW, SECRET_A, "a@example.test"]) expect(text).not.toContain(s);
  });

  it("one unreadable secret: nothing changes", async () => {
    db.prepare("UPDATE staff_users SET mfa_secret_enc = ? WHERE id = 2").run(await encryptWith("x".repeat(40), SECRET_B, 2));
    const before = one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc;
    await expect(rotateMfaKey(db, { oldKey: OLD, newKey: NEW, reason: "yearly key change" }, AUDIT)).rejects.toThrow(/staff #2 does not decrypt/);
    expect(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc).toBe(before);
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes").n).toBe(4);
    expect(one("SELECT COUNT(*) AS n FROM admin_audit").n).toBe(0);
    expect((await checkSecrets(db, OLD)).unreadable).toEqual([2]);
  });

  it("refuses bad keys and a missing reason before touching anything", async () => {
    await expect(rotateMfaKey(db, { oldKey: OLD, newKey: OLD, reason: "yearly key change" }, AUDIT)).rejects.toThrow(/must differ/);
    await expect(rotateMfaKey(db, { oldKey: OLD, newKey: "short", reason: "yearly key change" }, AUDIT)).rejects.toThrow(/NEXT is not set/);
    await expect(rotateMfaKey(db, { oldKey: OLD, newKey: NEW, reason: "x" }, AUDIT)).rejects.toThrow(/--reason/);
    expect(one("SELECT COUNT(*) AS n FROM staff_backup_codes").n).toBe(4);
  });

  it("a wrong audit key: nothing changes (the chain head must verify)", async () => {
    await rotateMfaKey(db, { oldKey: OLD, newKey: NEW, reason: "first rotation" }, AUDIT);
    const before = one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc;
    await expect(rotateMfaKey(db, { oldKey: NEW, newKey: OLD, reason: "second rotation" }, "w".repeat(40))).rejects.toThrow(/audit row does not verify/);
    expect(one("SELECT mfa_secret_enc FROM staff_users WHERE id = 1").mfa_secret_enc).toBe(before);
    expect(one("SELECT COUNT(*) AS n FROM admin_audit").n).toBe(1);
  });

  it("readVar prefers the environment; the action is a known CLI action", () => {
    ENV.ROTATE_TEST_VAR = "from-env";
    expect(readVar("ROTATE_TEST_VAR", "/nonexistent")).toBe("from-env");
    expect(readVar("NOT_SET_ANYWHERE_X", "/nonexistent")).toBeUndefined();
    expect(CLI_ACTIONS).toContain("staff:mfa-key-rotate");
  });
});
