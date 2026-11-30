// SEC-16: demo and dev shortcuts must never reach the production bundle.
// Run after `npm run build`. Fails when a marker of a dev-only shortcut
// appears in the built output:
//   - the vendored Sites dev sign-in (build/sites-vite-plugin.ts, dev server
//     only) with its fake user and cookie;
//   - the e2e test passphrase and staff seed script.
// Usage: node scripts/check-no-dev-shortcuts.mjs [dir]   (default: dist)
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";

const MARKERS = [
  "local_seedy",
  "seedy@sites.test",
  "__sites_local_auth",
  "Sites local sign-in",
  "localtestpassphrase",
  "E2E_STAFF_PASSPHRASE",
  "e2e-seed-staff",
];
const TEXT = /\.(m?js|cjs|json|html|css|txt|map|wasm\.js)$/;

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile() && TEXT.test(entry.name)) yield path;
  }
}

const root = process.argv[2] ?? "dist";
try {
  if (!(await stat(root)).isDirectory()) throw new Error("not a directory");
} catch {
  console.error(`check-no-dev-shortcuts: ${root} not found; run npm run build first`);
  process.exit(2);
}

const hits = [];
let scanned = 0;
for await (const path of files(root)) {
  scanned += 1;
  const text = await readFile(path, "utf8");
  for (const marker of MARKERS) {
    if (text.includes(marker)) hits.push(`${relative(".", path)}: ${marker}`);
  }
}

if (scanned === 0) {
  console.error(`check-no-dev-shortcuts: no files under ${root}`);
  process.exit(2);
}
if (hits.length) {
  console.error("Dev-only shortcut found in the production build:");
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
console.log(`check-no-dev-shortcuts: ${scanned} files clean`);
