// SEC-16: the build guard must fail on a planted dev shortcut.
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MARKERS, scan } from "../scripts/check-no-dev-shortcuts.mjs";

const made: string[] = [];
async function dir(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), "sec16-"));
  made.push(d);
  await mkdir(join(d, "server"), { recursive: true });
  await writeFile(join(d, "server", "index.js"), "export default {};\n");
  return d;
}
afterEach(async () => {
  for (const d of made.splice(0)) await rm(d, { recursive: true, force: true });
});

describe("check-no-dev-shortcuts (SEC-16)", () => {
  it("passes a clean build", async () => {
    const r = await scan(await dir());
    expect(r.code).toBe(0);
    expect(r.scanned).toBe(1);
  });

  it.each(MARKERS as string[])("fails on %s in a file with no extension", async (marker) => {
    const d = await dir();
    await writeFile(join(d, "server", "probe"), `x=${marker}`);
    const r = await scan(d);
    expect(r.code).toBe(1);
    expect(r.hits.join("\n")).toContain(marker);
  });

  it("checks .vars and .sql files too", async () => {
    const d = await dir();
    await writeFile(join(d, "server", ".dev.vars"), "E2E_STAFF_PASSPHRASE=x\n");
    await writeFile(join(d, "seed.sql"), "-- local_seedy\n");
    const r = await scan(d);
    expect(r.code).toBe(1);
    expect(r.hits).toHaveLength(2);
  });

  it("returns 2 for a missing or empty folder", async () => {
    expect((await scan(join(tmpdir(), "sec16-missing-folder"))).code).toBe(2);
    const empty = await mkdtemp(join(tmpdir(), "sec16-"));
    made.push(empty);
    expect((await scan(empty)).code).toBe(2);
  });
});
