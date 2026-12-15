// Rotate USAM_MFA_ENCRYPTION_KEY (R15) in the LOCAL D1 the service uses.
// Run on the server, from the repo root, with the service stopped and after a
// backup of .wrangler/state:
//
//   node scripts/rotate-mfa-key.mjs --check  [--vars <file>]              (reads only)
//   node scripts/rotate-mfa-key.mjs --reason "yearly key change" [--vars <file>]
//
// Keys come from the vars file (default ~/.usam/dev.vars) or the environment,
// never from the command line (it shows in the process list):
//   USAM_MFA_ENCRYPTION_KEY       the key in use now (old)
//   USAM_MFA_ENCRYPTION_KEY_NEXT  the new key, 32+ characters, different
//   USAM_AUDIT_HMAC_KEY           the audit key (no key: nothing changes)
//
// What it does, all or nothing:
//   1. Decrypts every stored TOTP secret with the old key and encrypts it again
//      with the new one (same format as lib/api/staff-mfa.ts: AES-GCM, bound to
//      the staff id, "v1:<iv>:<ciphertext>"). If ANY secret does not decrypt,
//      nothing changes.
//   2. Deletes all backup codes: they are one-way keyed hashes, so they cannot
//      move to the new key. Staff make new ones after their next sign-in
//      (staff home page). Their authenticator app keeps working unchanged.
//   3. Appends one audit row "staff:mfa-key-rotate" (actor server_cli) with the
//      counts and the reason. No secret, key or e-mail goes in it.
// Sessions are not touched (they do not depend on this key).
//
// After it, in the vars file: set USAM_MFA_ENCRYPTION_KEY to the new value,
// remove the _NEXT line, start the service. Starting with the OLD key after a
// rotation makes every MFA sign-in fail (secrets unreadable); fix by setting
// the new key, or restore the .wrangler/state backup.
// Last step: node scripts/audit-verify.mjs (exit 0 = chain intact).
// Runbook: docs/staff-mfa-key-rotation.md.

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { appendRowSync, dbPath, readKey } from "./audit-chain.mjs";
import { checkChainHead, scrubReason } from "./reset-staff-mfa.mjs";

const MIN_MFA_KEY_LENGTH = 32; // same as lib/api/staff-mfa.ts
const enc = new TextEncoder();

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** A value from the environment, else from the vars file. */
export function readVar(name, varsPath) {
  let value = process.env[name];
  const file = varsPath ?? join(homedir(), ".usam", "dev.vars");
  if (!value && existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = new RegExp(`^\\s*${name}\\s*=\\s*(.*)\\s*$`).exec(line);
      if (m) value = m[1].replace(/^["']|["']$/g, "");
    }
  }
  return value || undefined;
}

async function aesKey(material) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(`usam-mfa-aes:${material}`));
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const unb64 = (s) => new Uint8Array(Buffer.from(s, "base64"));

export async function decryptWith(material, stored, userId) {
  const [version, iv, ct] = String(stored).split(":");
  if (version !== "v1" || !iv || !ct) throw new Error("format");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv), additionalData: enc.encode(`staff:${userId}`) }, await aesKey(material), unb64(ct));
  return new TextDecoder().decode(plain);
}

export async function encryptWith(material, secret, userId) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`staff:${userId}`) }, await aesKey(material), enc.encode(secret));
  return `v1:${b64(iv)}:${b64(new Uint8Array(ct))}`;
}

function checkKeys(oldKey, newKey) {
  if (!oldKey || oldKey.length < MIN_MFA_KEY_LENGTH) throw new Error(`USAM_MFA_ENCRYPTION_KEY is not set (${MIN_MFA_KEY_LENGTH}+ characters).`);
  if (!newKey || newKey.length < MIN_MFA_KEY_LENGTH) throw new Error(`USAM_MFA_ENCRYPTION_KEY_NEXT is not set (${MIN_MFA_KEY_LENGTH}+ characters).`);
  if (newKey === oldKey) throw new Error("USAM_MFA_ENCRYPTION_KEY_NEXT must differ from the key in use.");
}

/** Read-only: how many secrets decrypt with the old key. */
export async function checkSecrets(db, oldKey) {
  const rows = db.prepare("SELECT id, mfa_secret_enc FROM staff_users WHERE mfa_secret_enc IS NOT NULL ORDER BY id").all();
  const unreadable = [];
  for (const r of rows) {
    try { await decryptWith(oldKey, r.mfa_secret_enc, Number(r.id)); } catch { unreadable.push(Number(r.id)); }
  }
  const codes = Number(db.prepare("SELECT COUNT(*) AS n FROM staff_backup_codes").get().n);
  return { secrets: rows.length, unreadable, backupCodes: codes };
}

/**
 * Re-encrypt every secret with the new key, delete backup codes, append the
 * audit row, in one transaction. Returns { secrets, backupCodes }.
 */
export async function rotateMfaKey(db, { oldKey, newKey, reason }, auditKey) {
  checkKeys(oldKey, newKey);
  const raw = String(reason ?? "").trim();
  if (raw.length < 5 || raw.length > 200) throw new Error("--reason is required (5 to 200 characters), for the audit log.");
  const cleanReason = scrubReason(raw);

  // Step 1 (no writes): every secret must decrypt; prepare the new ciphertexts.
  const rows = db.prepare("SELECT id, mfa_secret_enc FROM staff_users WHERE mfa_secret_enc IS NOT NULL ORDER BY id").all();
  const next = [];
  for (const r of rows) {
    let plain;
    try { plain = await decryptWith(oldKey, r.mfa_secret_enc, Number(r.id)); } catch {
      throw new Error(`The MFA secret of staff #${r.id} does not decrypt with USAM_MFA_ENCRYPTION_KEY. Nothing changed.`);
    }
    next.push({ id: Number(r.id), before: r.mfa_secret_enc, after: await encryptWith(newKey, plain, Number(r.id)) });
  }

  // Step 2: write all of it at once. A row that changed since step 1 aborts.
  db.exec("BEGIN IMMEDIATE");
  try {
    checkChainHead(db, auditKey);
    const update = db.prepare("UPDATE staff_users SET mfa_secret_enc = ? WHERE id = ? AND mfa_secret_enc = ?");
    for (const n of next) {
      if (Number(update.run(n.after, n.id, n.before).changes) !== 1) throw new Error(`Staff #${n.id} changed during the rotation. Nothing changed; run it again.`);
    }
    const left = Number(db.prepare("SELECT COUNT(*) AS n FROM staff_users WHERE mfa_secret_enc IS NOT NULL").get().n);
    if (left !== next.length) throw new Error("A staff member enrolled during the rotation. Nothing changed; run it again.");
    const codes = Number(db.prepare("SELECT COUNT(*) AS n FROM staff_backup_codes").get().n);
    db.prepare("DELETE FROM staff_backup_codes").run();
    appendRowSync(db, auditKey, {
      actor_type: "server_cli",
      action: "staff:mfa-key-rotate",
      target_type: "staff_users",
      before_json: JSON.stringify({ secrets: next.length, backupCodes: codes }),
      after_json: JSON.stringify({ secrets: next.length, backupCodes: 0 }),
      reason: cleanReason,
      result: "success",
    });
    db.exec("COMMIT");
    return { secrets: next.length, backupCodes: codes };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function ask(prompt) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (answer) => { rl.close(); resolve(answer); });
  });
}

async function main() {
  const vars = arg("vars");
  const oldKey = readVar("USAM_MFA_ENCRYPTION_KEY", vars);
  const { DatabaseSync } = await import("node:sqlite");
  if (process.argv.includes("--check")) {
    if (!oldKey || oldKey.length < MIN_MFA_KEY_LENGTH) throw new Error("USAM_MFA_ENCRYPTION_KEY is not set.");
    const db = new DatabaseSync(dbPath(arg("db")), { readOnly: true });
    try {
      const r = await checkSecrets(db, oldKey);
      console.log(`${r.secrets} MFA secrets, ${r.unreadable.length} unreadable${r.unreadable.length ? ` (staff ${r.unreadable.map((i) => `#${i}`).join(", ")})` : ""}, ${r.backupCodes} backup codes. Nothing changed.`);
      if (r.unreadable.length) process.exitCode = 2;
    } finally {
      db.close();
    }
    return;
  }
  const newKey = readVar("USAM_MFA_ENCRYPTION_KEY_NEXT", vars);
  checkKeys(oldKey, newKey);
  const auditKey = readKey(vars); // fail closed: no audit key, no change
  const db = new DatabaseSync(dbPath(arg("db")));
  try {
    const r = await checkSecrets(db, oldKey);
    console.log(`${r.secrets} MFA secrets will be re-encrypted; ${r.backupCodes} backup codes will be deleted (staff make new ones after sign-in).`);
    if (r.unreadable.length) throw new Error(`Secrets of staff ${r.unreadable.map((i) => `#${i}`).join(", ")} do not decrypt with the key in use. Nothing changed.`);
    const answer = (await ask('Type "rotate" to go on: ')).trim();
    if (answer !== "rotate") throw new Error("Not confirmed. Nothing changed.");
    const done = await rotateMfaKey(db, { oldKey, newKey, reason: arg("reason") }, auditKey);
    console.log(`Done: ${done.secrets} secrets re-encrypted, ${done.backupCodes} backup codes deleted. Now set USAM_MFA_ENCRYPTION_KEY to the new value, remove USAM_MFA_ENCRYPTION_KEY_NEXT, start the service.`);
  } finally {
    db.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(`rotate-mfa-key: ${error.message}`);
    process.exit(1);
  });
}
