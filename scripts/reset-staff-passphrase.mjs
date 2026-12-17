// Set a new passphrase for one staff account in the LOCAL D1 the service uses.
// For a staff member who forgot the passphrase, or typed it with the wrong keyboard
// layout when the account was made. Run on the server, from the repo root, with the
// service stopped and after a backup of .wrangler/state:
//
//   node scripts/reset-staff-passphrase.mjs --email person@example.com --reason "forgot passphrase, checked by call" [--vars <file>]
//
// It asks you to type the e-mail again, then the new passphrase twice (stdin only,
// not echoed on a terminal, never in argv or the environment, never printed).
// In ONE write transaction it: stores the new PBKDF2 hash; clears failed tries and
// any lock; ends all the person's sessions; and appends one audit entry
// "staff:passphrase-reset" (actor server_cli, target = staff id, session count, the
// reason; no e-mail, no passphrase, no hash). No audit key (USAM_AUDIT_HMAC_KEY in env
// or the --vars file, default ~/.usam/dev.vars): nothing changes.
//
// What it does NOT change: the two-step sign-in (MFA) stays as it is. A person who
// also lost the phone needs scripts/reset-staff-mfa.mjs as well.
// Who may run it: the OWNER only, after checking who is asking (call back on a number
// already on file). Keep names and numbers out of --reason: it shows in the process list.
// Undo: restore the .wrangler/state backup taken before the run, or run it again. The
// audit row stays and is correct either way.
// Last step: node scripts/audit-verify.mjs (exit 0 = chain intact).

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { appendRowSync, readKey } from "./audit-chain.mjs";
import { hashPassphrase } from "./create-staff.mjs";
import { checkChainHead, findStaff, scrubReason } from "./reset-staff-mfa.mjs";

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function ask(prompt, { secret = false } = {}) {
  return new Promise((resolve) => {
    const hide = secret && process.stdin.isTTY;
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
    if (hide) rl._writeToOutput = (s) => { if (s.includes(prompt)) process.stdout.write(prompt); };
    rl.question(prompt, (answer) => {
      rl.close();
      if (hide) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

/**
 * Store a new passphrase hash for the account with this e-mail, with its audit entry,
 * in one transaction (all or nothing). `hash` is a finished PBKDF2 hash, never plain text.
 * Returns { id, sessions }.
 */
export function resetStaffPassphrase(db, { email, hash, reason }, auditKey) {
  const raw = String(reason ?? "").trim();
  if (raw.length < 5 || raw.length > 200) throw new Error("--reason is required (5 to 200 characters), for the audit log.");
  if (!/^pbkdf2-sha256\$\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/.test(String(hash))) throw new Error("A finished passphrase hash is required.");
  const cleanReason = scrubReason(raw);
  db.exec("BEGIN IMMEDIATE");
  try {
    checkChainHead(db, auditKey);
    const user = db.prepare("SELECT id FROM staff_users WHERE email = ?").get(email);
    if (!user) throw new Error("No staff account with that email.");
    const id = Number(user.id);
    const sessions = Number(db.prepare("SELECT COUNT(*) AS n FROM staff_sessions WHERE user_id = ?").get(id).n);
    db.prepare("UPDATE staff_users SET password_hash = ?, failed_count = 0, locked_until = NULL WHERE id = ?").run(hash, id);
    db.prepare("DELETE FROM staff_sessions WHERE user_id = ?").run(id);
    appendRowSync(db, auditKey, {
      actor_type: "server_cli",
      action: "staff:passphrase-reset",
      target_type: "staff_user",
      target_id: id,
      before_json: JSON.stringify({ sessions }),
      after_json: JSON.stringify({ sessions: 0 }),
      reason: cleanReason,
      result: "success",
    });
    db.exec("COMMIT");
    return { id, sessions };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

async function main() {
  const email = (arg("email") ?? "").trim().toLowerCase();
  const reason = arg("reason");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("--email must be a valid email.");
  if (process.argv.some((a) => a.startsWith("--pass"))) throw new Error("Passphrases are read from stdin only.");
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
    console.log(`Found staff #${user.id}: ${user.display_name}, role ${user.role}.`);
    const again = (await ask("Type the email again to set a new passphrase for this person: ")).trim().toLowerCase();
    if (again !== email) throw new Error("The emails do not match. Nothing changed.");
    console.log("Use the ENGLISH keyboard layout unless the passphrase is meant to be Arabic.");
    const first = await ask("New passphrase (min 14 characters): ", { secret: true });
    if (process.stdin.isTTY) {
      const second = await ask("Repeat passphrase: ", { secret: true });
      if (first !== second) throw new Error("Passphrases do not match. Nothing changed.");
    }
    const hash = await hashPassphrase(first);
    const r = resetStaffPassphrase(db, { email, hash, reason }, auditKey);
    console.log(`Passphrase set for staff #${r.id}: lock cleared, ${r.sessions} sessions ended. Sign in at /admin.`);
  } finally {
    db.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(`reset-staff-passphrase: ${error.message}`);
    process.exit(1);
  });
}
