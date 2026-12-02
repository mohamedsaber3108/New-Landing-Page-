// SEC-16: demo and dev shortcuts must never reach the production bundle.
// Run after "npm run build" (CI does, and DEPLOY_BATCH step 4 does on the box).
// Fails when a marker of a dev-only shortcut appears in ANY built file:
//   - the vendored Sites dev sign-in (build/sites-vite-plugin.ts, dev server
//     only) with its fake user and cookie;
//   - the e2e test passphrase and staff seed script.
// Every file is read as bytes, whatever its extension, so .vars, .sql, .svg,
// .wasm and files with no extension are all checked.
// Usage: node scripts/check-no-dev-shortcuts.mjs [dir]   (default: dist)
// Exit: 0 clean, 1 a marker found, 2 the folder is missing or empty.
import { lstat, readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

export const MARKERS = [
  "local_seedy",
  "seedy@sites.test",
  "__sites_local_auth",
  "Sites local sign-in",
  "localtestpassphrase",
  "E2E_STAFF_PASSPHRASE",
  "e2e-seed-staff",
];

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile() || entry.isSymbolicLink()) yield path;
  }
}

export async function scan(root) {
  try {
    if (!(await lstat(root)).isDirectory()) return { code: 2, scanned: 0, hits: [] };
  } catch {
    return { code: 2, scanned: 0, hits: [] };
  }
  const needles = MARKERS.map((marker) => [marker, Buffer.from(marker, "utf8")]);
  const hits = [];
  let scanned = 0;
  for await (const path of files(root)) {
    let bytes;
    try {
      bytes = await readFile(path);
    } catch {
      continue; // a dangling symlink has nothing to ship
    }
    scanned += 1;
    for (const [marker, needle] of needles) {
      if (bytes.includes(needle)) hits.push(`${relative(".", path)}: ${marker}`);
    }
  }
  if (scanned === 0) return { code: 2, scanned, hits };
  return { code: hits.length ? 1 : 0, scanned, hits };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = process.argv[2] ?? "dist";
  const { code, scanned, hits } = await scan(root);
  if (code === 2) {
    console.error(`check-no-dev-shortcuts: nothing to scan under ${root}; run npm run build first`);
  } else if (code === 1) {
    console.error("Dev-only shortcut found in the production build:");
    for (const hit of hits) console.error(`  ${hit}`);
  } else {
    console.log(`check-no-dev-shortcuts: ${scanned} files clean`);
  }
  process.exit(code);
}
