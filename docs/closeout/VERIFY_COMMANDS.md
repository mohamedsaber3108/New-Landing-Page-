# Landing (usamif.com) verify commands, 2026-12-05

Main: 97fb9a2982f71cc76c733109f46dd87a16cb5ee6 (fdf10ed + docs/closeout). Live: 97fb9a2982f71cc76c733109f46dd87a16cb5ee6, confirmed on the server 2026-12-05 (owner output; before: f41e530f6f0526c1ae0ca131f1d0e98367a80f63). Runtime: node v22.23.3, wrangler 4.92.0, miniflare 4.20260515.0, workerd 1.20260515.1. The deploy is done; parts 1 to 4 below are for re-checking, and part 5 is history.
Server: EC2 `ip-172-31-17-101`, user `ubuntu`, repo `/home/ubuntu/usam`, service `usam`, port 8787. Secrets are named, never printed: USAM_AUDIT_HMAC_KEY, USAM_MFA_ENCRYPTION_KEY, in `/home/ubuntu/.usam/dev.vars`.
Run one command at a time. Stop at the first answer that differs from "Expect".

## 1. Laptop: GitHub state
Run in your clone of New-Landing-Page-.

```
git fetch --all --prune
```
Expect: no error.

```
git rev-parse origin/main
```
Expect: `97fb9a2982f71cc76c733109f46dd87a16cb5ee6` (PR 92 merge; fdf10ed plus docs/closeout only), or a later docs-only merge. Any code merged after it is not live: re-check CHECKLIST.md.

```
git branch -r --no-merged origin/main
```
Expect these 5 landing lines: `origin/landing/chore-ci`, `origin/landing/docs-env-names`, `origin/landing/feat-lead-notify`, `origin/landing/feat-rate-limits`, `origin/landing/tst08-09-smoke-screens`. Closeout branches (`origin/closeout/...`) may also be listed until deleted.

```
git rev-list --count f41e530..origin/main
```
Expect: `157`.

```
git merge-base --is-ancestor f41e530 origin/main
```
Expect: no output and exit code 0 (live is behind main, a clean fast-forward).

## 2. Server: which sha is deployed
```
git -C /home/ubuntu/usam rev-parse HEAD
```
Expect now: `97fb9a2982f71cc76c733109f46dd87a16cb5ee6` (confirmed 2026-12-05; it was f41e530 before). Anything else: send the output to chat-3.

```
git -C /home/ubuntu/usam status --short
```
Expect: empty (the old untracked `docs/OLD-TO-NEW-URL-MAP.md` may show).

```
git -C /home/ubuntu/usam fetch origin
```
```
git -C /home/ubuntu/usam rev-list --count HEAD..origin/main
```
Expect now: `0` (it was 157 before the deploy).

```
sudo systemctl status usam --no-pager
```
Expect: `active (running)`.

```
node -v
```
Expect: v22.23.3 on the server (package.json engines: v22.13.0 or newer).

```
npm --prefix /home/ubuntu/usam ls wrangler workerd miniflare
```
Expect: `wrangler@4.92.0`, `miniflare@4.20260515.0`, `workerd@1.20260515.1` (no package changes in the deploy).

## 3. Public checks (any machine)
```
curl -s -o /dev/null -w "%{http_code}\n" https://usamif.com/
```
Expect: `200`.
```
curl -s -o /dev/null -w "%{http_code}\n" https://usamif.com/api/v1/status
```
Expect: `200`.
```
curl -s -o /dev/null -w "%{http_code}\n" https://usamif.com/contact
```
Expect: `200`.
```
curl -s -o /dev/null -w "%{http_code}\n" -X POST -H "Content-Type: application/json" -d '{"kind":"waitlist"}' https://usamif.com/api/v1/leads
```
Expect: `422` (nothing is saved).
```
curl -s -o /dev/null -w "%{http_code}\n" https://usamif.com/api/v1/admin/leads
```
Expect: `401`.
Seen by chat-3 on 2026-12-05 after the deploy: / 200, bad waitlist POST 422, /admin/setup 200, /api/v1/admin/consent 401, /api/v1/admin/staff 401. New in PRs 44 to 89:
```
curl -s -o /dev/null -w "%{http_code}\n" https://usamif.com/admin/setup
```
Expect: `200`.
```
curl -s -o /dev/null -w "%{http_code}\n" https://usamif.com/api/v1/admin/consent
```
Expect: `401`.
```
curl -s https://usamif.com/about | grep -o 'canonical" href="[^"]*"'
```
Expect after the deploy: `canonical" href="https://usamif.com/about"`. Before the deploy it prints the home URL (the bug fixed by PR 82). The other 24 pages are in DEPLOY_NOW-fdf10ed-5.md.

## 4. Build and test (a clone with Node 22.13 or newer)
```
npm ci
```
```
npm run lint
```
```
npx tsc --noEmit
```
```
npm test
```
Expect on fdf10ed: 91 test files, 1137 tests passed, 0 failed (chat-3 record, 2026-12-04 15:55 UTC; not re-run for this closeout).
```
npm run build
```
Expect: exit 0. CI runs the same steps (`.github/workflows/ci.yml`).

## 5. Redeploy record: f41e530 to fdf10ed (done 2026-12-05, live 97fb9a2)
Done: backup (no diff), 0 duplicate groups, 0008 3/3, 0009 1/1, smoke PASS (250 requests), audit-verify OK. Still open for the owner: part 5 canonicals and step 9 browser checks. The text below is the record and the undo path. This is covered by the newest sheet. Do not use older DEPLOY_NOW-<sha> sheets. Files are in `usam-ops-status/outputs/landing/` (named by `DEPLOY_NOW-CURRENT.md`):

| Order | File | What it does |
|---|---|---|
| 1 | `DEPLOY_NOW-fdf10ed-1.md` | Checks live sha and runtime, backs up the whole state (`/home/ubuntu/usam-state-backup-fdf10ed`), checks package and drizzle diffs, fast-forwards, `npm ci`, build |
| 2 | `DEPLOY_NOW-fdf10ed-2.md` | Lists tables, duplicate check (STOP above 0), migration 0008, migration 0009, lists tables again |
| 3 | `DEPLOY_NOW-fdf10ed-3.md` | Starts the service, smoke test (PASS), 10-minute log watch, live checks, UNDO block |
| 4 | `DEPLOY_NOW-fdf10ed-5.md` | Page and canonical checks (read-only) |
| later | `DEPLOY_NOW-fdf10ed-4.md` | Optional CSP enforce. Do not run it in the same session. |

Backup first (inside part 1 step 3):
```
sudo systemctl stop usam
```
```
sudo cp -a /home/ubuntu/usam/.wrangler/state /home/ubuntu/usam-state-backup-fdf10ed
```
```
sudo diff -rq /home/ubuntu/usam/.wrangler/state /home/ubuntu/usam-state-backup-fdf10ed
```
Expect: no output. Then `sudo systemctl start usam`.

Duplicate check before migration 0009 (part 2 step 7b) must print `duplicate groups: 0`. Any other number: STOP, start the old build (`sudo systemctl start usam`), send the output to chat-3.

Undo (part 3): stop the service, move `/home/ubuntu/usam/.wrangler/state` to `/home/ubuntu/usam-state-failed-fdf10ed`, copy the backup back, `git -C /home/ubuntu/usam checkout --detach f41e530f6f0526c1ae0ca131f1d0e98367a80f63`, remove `dist` and `.vinext`, `npm ci`, `npm run build`, start, smoke. This also removes migrations 0008 and 0009 because the backup was taken before them.

Known sheet notes: status-latest 915232b has `node -v` (v22.13.0 or newer) and `npm ls wrangler workerd miniflare` (wrangler@4.92.0) as STOP checks in part 1 step 2, and GET / = 200 and a bad waitlist POST to /api/v1/leads = 422 in part 3 step 8. This file matches them (pass 2 compared). `/api/v1/status` and `/contact` are not in it; use part 3 above. Anything written between the part 1 backup and the migration is lost on undo (small window).
Do not on real accounts: test invites, disable, role change, export, publish. Do not run `scripts/reset-staff-mfa.mjs`.
