# DEPLOY (usamif.com landing)

Written for the owner. The agent never deploys. Every block below is copy-paste ready and runs on the server unless it says otherwise.

- Server: EC2 `ip-172-31-17-101`, user `ubuntu`, repo `/home/ubuntu/usam`, service `usam` (systemd, wrangler/workerd on port 8787), behind nginx.
- Secrets file: `/home/ubuntu/.usam/dev.vars` (mode 600, outside the repo). The service copies it at start (`npm start` runs `scripts/stage-dev-vars.mjs`).
- No block uses `exit`. A failed step prints STOP or FAILED and the block rolls back by itself.

## 0. Before anything: on GitHub and in the AWS console

1. **Deploy source.** The only branch to deploy is `main`, after [PR #104](https://github.com/mohamedsaber3108/New-Landing-Page-/pull/104) (`landing/chore-overnight-integration`) is merged into it. PR #105 (vitest 5, dev only) is already merged into that integration branch, so it needs no separate merge. The block in step 3 deploys `origin/main` exactly as merged; do not deploy the integration branch or any `landing/*` branch directly.
2. Merge PR #104 on GitHub after its checks are green.
3. EC2 console, Volumes: select the server's volume, Create snapshot. Wait until it says `completed`.

## 1. Connect

From your computer (your own key file):

```
ssh -i ~/.ssh/<your-key>.pem ubuntu@usamif.com
```

## 2. Env vars (check once)

The deploy needs no new secret. Check the names that must exist (values are not printed):

```
for k in USAM_ADMIN_TOKEN USAM_MFA_ENCRYPTION_KEY USAM_AUDIT_HMAC_KEY CSP_MODE; do grep -q "^$k=" /home/ubuntu/.usam/dev.vars && echo "ok  $k" || echo "MISSING $k"; done
```

Expect `ok` for all four (`CSP_MODE=enforce` is on since the last deploy). If one is missing, add it as one `NAME=value` line with `nano /home/ubuntu/.usam/dev.vars`. Make random values with `openssl rand -hex 32`. Never change `USAM_AUDIT_HMAC_KEY` or `USAM_MFA_ENCRYPTION_KEY` once they are set (see section 6 for the MFA key).

Optional, only when you decide (R18): retire the shared admin token after a date. Add `USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD` to the same file. Leave it out to keep the token working.

| Setting | Needed for | If missing |
|---|---|---|
| `USAM_ADMIN_TOKEN` | shared admin token sign-in (break glass) | Admin sign-in with that token fails closed |
| `USAM_MFA_ENCRYPTION_KEY` | encrypt staff TOTP secrets | Staff MFA does not work; rotate only with `docs/staff-mfa-key-rotation.md` |
| `USAM_AUDIT_HMAC_KEY` | sign audit rows | audited writes refuse (fail closed) |
| `CSP_MODE` | `enforce` keeps the enforcing CSP | set `enforce`; do not leave blank |

Ports and network: the app listens on `127.0.0.1:8787` behind nginx, which serves 80/443. **No new security-group rule, port or DNS record is needed.** If the host is new, allow only SSH 22 from your IP and HTTP/HTTPS 80/443 from the internet, as the current server already does.

## 3. Pull, install, build, migrate, restart, check (one block)

Paste the whole block. It: checks the service is running, backs up the database state, pulls `origin/main`, installs, builds, applies the new migrations, starts the service, runs the checks, and rolls back on any failure.

```
cd /home/ubuntu/usam
git fetch origin
NEW=$(git rev-parse origin/main)
OLD=$(git rev-parse HEAD)
echo "deploying $NEW (live now $OLD)"
usam_check() {
  F=0
  for p in / /pricing /about /faq /contact /docs /docs/getting-started/what-is-usam /api/v1/status /api/v1/flags /api/v1/faqs /api/v1/site-notices /api/v1/plans /robots.txt /sitemap.xml \
           /admin /admin/overview /admin/leads /admin/leads/1 /admin/pages /admin/announcements /admin/products /admin/plans /admin/site-switches /admin/page-feedback /admin/staff /admin/my-account; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8787$p"); [ "$c" = 200 ] || { echo "FAIL $p $c"; F=1; }
  done
  for p in /api/v1/admin/leads/assign "/api/v1/admin/leads/notes?leadId=1" "/api/v1/admin/content/entry?key=home" /api/v1/admin/feedback; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8787$p"); [ "$c" = 401 ] || [ "$c" = 403 ] || { echo "FAIL admin route $p $c"; F=1; }
  done
  node scripts/smoke-workerd.mjs http://127.0.0.1:8787 50 > /tmp/usam-smoke.log 2>&1 || { echo "FAIL smoke"; tail -5 /tmp/usam-smoke.log; F=1; }
  [ "$F" = 0 ]
}
usam_rollback() {
  echo "ROLLING BACK to $OLD"
  sudo systemctl stop usam
  rm -rf .wrangler/state.failed
  mv .wrangler/state .wrangler/state.failed && cp -a "$B" .wrangler/state && diff -rq "$B" .wrangler/state
  git checkout --detach "$OLD" && rm -rf dist .vinext && npm ci && npm run build && sudo systemctl start usam && sleep 8
  curl -s -o /dev/null -w 'after rollback: %{http_code}\n' http://127.0.0.1:8787/
}
usam_deploy() {
  if ! systemctl is-active --quiet usam; then echo "STOP: service not running, nothing changed"; return 1; fi
  sudo systemctl stop usam
  B=/home/ubuntu/usam-state-backup-$(date +%Y%m%d-%H%M)
  if ! { cp -a .wrangler/state "$B" && diff -rq .wrangler/state "$B"; }; then echo "STOP: state backup failed"; sudo systemctl start usam; return 1; fi
  echo "BACKUP-OK $B"
  printf 'OLD=%s\nB=%s\n' "$OLD" "$B" > /home/ubuntu/usam-last-deploy.env
  if ! { git checkout --detach "$NEW" && rm -rf dist .vinext && npm ci && npm ls wrangler workerd && npm run build; }; then echo "BUILD FAILED"; usam_rollback; return 1; fi
  for m in $(ls drizzle/*.sql | sort); do
    n=$(basename "$m" .sql); case "$n" in 0010_*|0011_*|0012_*|0013_*|0014_*|0015_*|0016_*|0017_*|0018_*) ;; *) continue ;; esac
    echo "migration $n"
    if ! node scripts/apply-migration-local.mjs "$m"; then echo "MIGRATION FAILED"; usam_rollback; return 1; fi
  done
  sudo systemctl start usam && sleep 8
  if usam_check; then echo "DEPLOY PASS $(git rev-parse --short HEAD) backup $B"; return 0; fi
  echo "DEPLOY FAILED"; usam_rollback; return 1
}
usam_deploy
```

Expect a line `DEPLOY PASS <commit> backup <folder>`. Keep the backup folder name.

Notes:
- The migration step applies 0010 to 0018. Live `79a941c` already has 0010 to 0013; the helper skips objects that already exist, so they do nothing. New since `79a941c`:
  - `0014_staff_language` adds one empty column `staff_users.language` (no existing value changes).
  - `0015_content_versions` adds a new table `content_versions` (history of published page text).
  - `0016_lead_notes` adds a new table `lead_notes` (internal notes on leads).
  - `0017_pricing` adds three new tables: `pricing_catalogue`, `pricing_versions` and `fx_rates` (plans, prices and exchange rates). They start empty and no price is public.
  - `0018_usage_days` adds anonymous daily tool counts. It stores only day, fixed event, language and count.
  None of them deletes or changes existing data. The state backup above is the copy taken first. Undo files: `drizzle/down/0014_*.down.sql`, `0015_*`, `0016_*`, `0017_*` (0016 says how to save the notes before it drops them).
- New screens checked by `usam_check`: `/admin/pages`, `/admin/announcements`, `/admin/page-feedback`, `/admin/leads/<id>`, and the public `/api/v1/site-notices`. New admin APIs must answer 401 or 403 without a session.
- After the deploy, in a browser: sign in to `/admin`, open Pages and text, Announcements, Products (Edit text and links), Site switches (three new switches and their messages), Page feedback, a lead's details (add a note), Staff (Reset buttons, Super Admin only) and My account (Change passphrase). Nothing goes live until a Super Admin publishes.
- The runtime packages (wrangler 4.92.0, workerd 1.20260515.1) do not change in this deploy; `npm ls wrangler workerd` prints them.

## 4. Check the site is live

From anywhere (your computer or the server):

```
curl -s -o /dev/null -w '%{http_code}\n' https://usamif.com/
curl -s -o /dev/null -w '%{http_code}\n' https://usamif.com/changelog   # 404 on purpose: the page was removed
curl -s -H 'Cookie: usam-locale=ar' https://usamif.com/docs | grep -c 'rel="preload" href="/fonts'
curl -sI https://usamif.com/ | grep -i '^content-security-policy:' | cut -c1-40
```

Expect `200`, `404` (the changelog page is removed on purpose), `0`, and a `content-security-policy:` line.

Then in a browser: https://usamif.com/admin, sign in, and open Leads (assignee), Privacy requests (work form), Notifications (Try sending again), Policies (Edit text, and the FAQ text card) and System health (product registry; Super Admin also sees Site switches). The console must show no red errors.

## 5. Undo later (if a problem shows after the deploy)

The deploy block saved the old commit and the backup folder in `/home/ubuntu/usam-last-deploy.env`. This block reads them, so nothing needs filling in. Note: it also undoes any data written since the deploy (new leads and so on), because it restores the backup.

```
cd /home/ubuntu/usam
usam_undo() {
  if [ ! -f /home/ubuntu/usam-last-deploy.env ]; then echo "STOP: no saved deploy info, nothing changed"; return 1; fi
  . /home/ubuntu/usam-last-deploy.env
  if [ -z "$OLD" ] || [ ! -d "$B" ]; then echo "STOP: saved deploy info is incomplete, nothing changed"; return 1; fi
  echo "undo to $OLD with backup $B"
  sudo systemctl stop usam
  mv .wrangler/state ".wrangler/state.undo-$(date +%s)" && cp -a "$B" .wrangler/state && diff -rq "$B" .wrangler/state
  git checkout --detach "$OLD" && rm -rf dist .vinext && npm ci && npm run build && sudo systemctl start usam && sleep 8
  curl -s -o /dev/null -w 'after undo: %{http_code}\n' http://127.0.0.1:8787/
}
usam_undo
```

Expect `after undo: 200`. If the old commit does not start, restore the EBS snapshot from step 0.

## 6. Things only the owner does (by hand)

| What | When | How |
|---|---|---|
| Merge the PR on GitHub | before the deploy | step 0 |
| EBS snapshot | before every deploy or reboot | step 0 |
| Server reboot (pending kernel updates) | when convenient | snapshot; `systemctl is-enabled usam` must print `enabled`; `sudo reboot`; after 2 minutes reconnect, paste `usam_check` from step 3 and run `usam_check && echo REBOOT-OK` |
| Retire the shared admin token (R18) | when every admin has a staff account with MFA | add `USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD` to `/home/ubuntu/.usam/dev.vars`, then `sudo systemctl restart usam` |
| Change the MFA key (R15) | if it leaked, or yearly | `docs/staff-mfa-key-rotation.md` |
| Publish edited policy text (R13c) | only after counsel approved the draft | Super Admin, Policies, Edit text, Publish draft |
| Publish edited FAQ text (R14c) | when you approve the draft an Admin saved | Super Admin, Policies, FAQ text card, Publish draft |
| Turn the Install app button off or on (R14a) | if you want it hidden | Super Admin, System health, Site switches |
| Open decisions and blocked items | any time | `PROGRESS.md`, section "Needs from me" |

No new ports, security group rules or DNS records are needed.
