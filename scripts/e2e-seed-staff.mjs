// CI helper for the e2e job (L-A3a): add ONE test staff account to the local
// test D1 (after scripts/e2e-migrate.mjs), so e2e/admin.spec.mjs can sign in
// and enrol MFA. Never run against a real database.
//
//   node scripts/e2e-seed-staff.mjs
//
// Reads E2E_STAFF_EMAIL (default e2e.admin@example.test) and
// E2E_STAFF_PASSPHRASE (required; the CI job makes a random one per run and
// masks it). Role: admin (MFA required, so the enrol flow runs).

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { hashPassphrase } from "./create-staff.mjs";

const email = (process.env.E2E_STAFF_EMAIL ?? "e2e.admin@example.test").toLowerCase();
const passphrase = process.env.E2E_STAFF_PASSPHRASE;
if (!passphrase) {
  console.error("e2e-seed-staff: E2E_STAFF_PASSPHRASE is not set.");
  process.exit(1);
}
const dir = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";
const files = readdirSync(dir).filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite");
if (files.length !== 1) {
  console.error(`e2e-seed-staff: expected one D1 sqlite file in ${dir}, found ${files.length}.`);
  process.exit(1);
}
const { DatabaseSync } = await import("node:sqlite");
const db = new DatabaseSync(join(dir, files[0]));
try {
  db.prepare("INSERT INTO staff_users (email, display_name, role, password_hash, created_at, failed_count) VALUES (?, ?, 'admin', ?, ?, 0)").run(
    email, "E2E Admin", await hashPassphrase(passphrase), new Date().toISOString(),
  );
} finally {
  db.close();
}
console.log("e2e-seed-staff: test admin account added.");
