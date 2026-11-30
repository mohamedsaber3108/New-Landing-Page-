# Runtime pin and local state backup (incident 2026-11-30)

## What happened
- 3d03cf1 went live with the PR #19 runtime bump: wrangler 4.92.0 -> 4.169.0, workerd 1.20260515.1 -> 1.20261127.1, miniflare 4.20260515.0 -> 5.20261127.0-beta.
- On the live server GET / made workerd abort: "memory allocation of 256 bytes failed", signal 6, "Workers runtime crashed". HEAD / still answered 200.
- The rollback to 8e16c7f (old runtime) could not start: "SQLite failed ... table _cf_ALARM has 3 columns but 2 values were supplied". The newer workerd had rewritten the local Durable Object / D1 sqlite under .wrangler/state, one way.

## What this PR does
- Pins wrangler, @cloudflare/vite-plugin, @cloudflare/workers-types and the miniflare sharp override back to the 8e16c7f versions (package.json and package-lock.json byte-identical to 8e16c7f). App code is unchanged.
- Adds scripts/smoke-workerd.mjs: GETs /, / in Arabic, /about, /contact and /api/v1/status against the real runtime (`npm start`), 50 rounds by default; fails on any non-200, connection error or cut-short home page.

## Deploy rule from now on
1. Pre-check: the service must be running healthy on the current commit before the deploy. That proves the current runtime opens this state. If not, stop and restore the disk snapshot first.
2. Stop the service, then copy the WHOLE `.wrangler/state` folder to a dated folder OUTSIDE the repo and verify it: `sudo systemctl stop usam && B=/home/ubuntu/usam-state-backup-$(date +%Y%m%d-%H%M) && cp -a /home/ubuntu/usam/.wrangler/state "$B" && diff -rq /home/ubuntu/usam/.wrangler/state "$B" && echo BACKUP-OK "$B"`.
3. After `npm ci`, check `npm ls wrangler workerd` shows the expected versions before starting.
4. After start, run `node scripts/smoke-workerd.mjs http://127.0.0.1:8787 50`. Any FAIL: roll back.
5. Undo: stop the service, move the current `.wrangler/state` aside, copy the backup folder back and verify it with `diff -rq`, then check out the old commit, `npm ci`, build, start. If the old commit still does not start, restore the disk snapshot.

Incident note: restoring only the D1 file was not enough. The newer workerd also rewrote d1 `metadata.sqlite` (-wal/-shm), and the flagship, kv, r2, cache and observability folders under `.wrangler/state/v3`. Always copy and restore the whole folder.

## Upgrading the runtime later
Only after a test on a COPY of the live `.wrangler/state` with the same CPU type as the live server, plus the smoke test. Never on the live folder first.
