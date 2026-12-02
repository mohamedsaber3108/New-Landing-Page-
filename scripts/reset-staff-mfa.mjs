// Reset one staff member's two-step sign-in (MFA) in the LOCAL D1 the
// service uses (L-A1d). For a staff member who lost their phone AND all
// backup codes. Run on the server, from the repo root, with the service
// stopped and after a backup of .wrangler/state:
//
//   node scripts/reset-staff-mfa.mjs --email person@example.com --reason "lost phone, checked by call" [--vars <file>]
//
// It asks you to type the e-mail again (stdin) before it changes anything.
// In ONE write transaction it: clears the stored MFA secret, the enabled time
// and the last used step; clears failed tries and any lock; removes the
// person's backup codes; ends all their sessions; and appends one audit
// entry "staff:mfa-reset" (actor server_cli, target = staff id, before and
// after counts, the reason). No audit key (USAM_AUDIT_HMAC_KEY in env or the
// --vars file, default ~/.usam/dev.vars): nothing changes. The e-mail is never
// written to the audit log. After it: the person signs in with their
// passphrase and enrols MFA again (super_admin and admin must).
//
// What it does NOT change: the passphrase stays the same. Because the reset
// also clears the lock and failed tries, a stolen passphrase plus a convincing
// phone call is the whole attack, so the identity check matters:
//   - Only the OWNER approves a reset, never the person asking for it.
//   - Call the person back on a number already on file (not one they give in
//     the request) and check who they are before running this.
//   - Keep names and numbers out of --reason: it shows in the process list.
// Undo: if the wrong person was reset, stop the service and restore the
// .wrangler/state backup taken before the run, or have the person enrol
// again. The audit row stays and is correct either way.
// Last step: run node scripts/audit-verify.mjs (exit 0 = chain intact).
// Runbook: docs/staff-mfa-reset.md.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { appendRowSync, readKey, rowHash } from "./audit-chain.mjs";

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function ask(prompt) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (answer) => { rl.close(); resolve(answer); });
  });
}

// Same rules as scrubText in lib/api/audit.ts: no e-mail or phone number in
// the log, 200 code points at most.
const EMAIL = /[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+/g;
const PHONE = /\+?\d[\d\s().-]{5,}\d/g;
export function scrubReason(text) {
  const clean = String(text)
    .replace(EMAIL, "[email]")
    .replace(PHONE, (m) => (m.replace(/\D/g, "").length >= 8 && !/^\d{4}-\d{2}-\d{2}/.test(m) ? "[number]" : m));
  return Array.from(clean).slice(0, 200).join("");
}

/** The newest audit row must verify with this key, so a wrong key never extends the chain. */
export function checkChainHead(db, key) {
  const last = db.prepare("SELECT * FROM admin_audit ORDER BY id DESC LIMIT 1").get();
  if (!last) return;
  if (rowHash(key, last.prev_hash, last) !== last.hash) {
    throw new Error("The newest audit row does not verify with this USAM_AUDIT_HMAC_KEY (wrong key or a changed log). Nothing changed; run scripts/audit-verify.mjs.");
  }
}

/** Who the e-mail belongs to, for the confirm step (no secrets). */
export function findStaff(db, email) {
  return db.prepare("SELECT id, display_name, role, mfa_enabled_at FROM staff_users WHERE email = ?").get(email) ?? null;
}

/**
 * Reset MFA for the account with this e-mail, with its audit entry, in one
 * transaction (all or nothing). Returns { id, backupCodes, sessions }.
 */
export function resetStaffMfa(db, { email, reason }, auditKey) {
  const raw = String(reason ?? "").trim();
  if (raw.length < 5 || raw.length > 200) throw new Error("--reason is required (5 to 200 characters), for the audit log.");
  const cleanReason = scrubReason(raw);
  db.exec("BEGIN IMMEDIATE");
  try {
    checkChainHead(db, auditKey);
    const user = db.prepare("SELECT id, role, mfa_enabled_at FROM staff_users WHERE email = ?").get(email);
    if (!user) throw new Error("No staff account with that email.");
    const id = Number(user.id);
    const codes = Number(db.prepare("SELECT COUNT(*) AS n FROM staff_backup_codes WHERE user_id = ?").get(id).n);
    const sessions = Number(db.prepare("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = ?").get(id).n);
    db.prepare(
      "UPDATE staff_users SET mfa_secret_enc = NULL, mfa_enabled_at = NULL, mfa_last_step = 0, failed_count = 0, locked_until = NULL WHERE id = ?",
    ).run(id);
    db.prepare("DELETE FROM staff_backup_codes WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM staff_sessions WHERE user_id = ?").run(id);
    appendRowSync(db, auditKey, {
      actor_type: "server_cli",
      action: "staff:mfa-reset",
      target_type: "staff_user",
      target_id: id,
      before_json: JSON.stringify({ mfa: user.mfa_enabled_at ? "on" : "off", backupCodes: codes, sessions }),
      after_json: JSON.stringify({ mfa: "off", backupCodes: 0, sessions: 0 }),
      reason: cleanReason,
      result: "success",
    });
    db.exec("COMMIT");
    return { id, backupCodes: codes, sessions };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

async function main() {
  const email = (arg("email") ?? "").trim().toLowerCase();
  const reason = arg("reason");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("--email must be a valid email.");
  // Fail closed before touching anything: no audit key, no reset.
  const auditKey = readKey(arg("vars"));

  const dir = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";
  const files = readdirSync(dir).filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite");
  if (files.length !== 1) throw new Error(`Expected one D1 sqlite file in ${dir}, found ${files.length}.`);
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(join(dir, files[0]));
  try {
    const user = findStaff(db, email);
    if (!user) throw new Error("No staff account with that email. Nothing changed.");
    console.log(`Found staff #${user.id}: ${user.display_name}, role ${user.role}, MFA ${user.mfa_enabled_at ? "on" : "off"}.`);
    const again = (await ask("Type the email again to reset MFA for this person: ")).trim().toLowerCase();
    if (again !== email) throw new Error("The emails do not match. Nothing changed.");
    const r = resetStaffMfa(db, { email, reason }, auditKey);
    console.log(`MFA reset for staff #${r.id}: ${r.backupCodes} backup codes removed, ${r.sessions} sessions ended. They must enrol again at /admin.`);
  } finally {
    db.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(`reset-staff-mfa: ${error.message}`);
    process.exit(1);
  });
}
