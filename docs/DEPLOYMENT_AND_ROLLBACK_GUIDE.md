# Deployment and rollback

Server: EC2 `ip-172-31-17-101`, user `ubuntu`, repo `/home/ubuntu/usam`, service `usam` (systemd, wrangler/workerd), port 8787, behind nginx.
Rules: `docs/deploy-runtime-and-state.md` (state backup, runtime pin). Only the owner runs these blocks. Paste each block whole into the server shell. No block uses `exit`; failures print STOP and roll back.

## 0. Before any deploy or reboot: disk snapshot

From a machine with AWS credentials (not the server; it has no `aws`), or in the EC2 console (Volumes, Create snapshot):

```
aws ec2 describe-instances --filters "Name=private-dns-name,Values=ip-172-31-17-101*" --query "Reservations[].Instances[].BlockDeviceMappings[].Ebs.VolumeId" --output text
aws ec2 create-snapshot --volume-id <VOLUME_ID> --description "usam before deploy $(date +%F)"
```

Wait until the snapshot state is `completed`.

## 1. Deploy a commit

Set `NEW` to the merge commit on main.

```
cd /home/ubuntu/usam
NEW=<NEW_SHA>
OLD=$(git rev-parse HEAD)
usam_check() {
  F=0
  for p in / /pricing /changelog /about /contact /status /sitemap /docs /docs/getting-started/what-is-usam /docs/getting-started/create-an-account /api/v1/status /robots.txt /sitemap.xml; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8787$p"); [ "$c" = 200 ] || { echo "FAIL $p $c"; F=1; }
  done
  for p in /preview /preview/pricing /design-check; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8787$p"); [ "$c" = 404 ] || { echo "FAIL $p should be 404, got $c"; F=1; }
  done
  curl -s http://127.0.0.1:8787/robots.txt | grep -q '^Disallow: /api/' || { echo "FAIL robots"; F=1; }
  curl -s -A 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' http://127.0.0.1:8787/pricing | tr '\n' ' ' | sed 's#</head>.*##' | grep -q '<meta name="description"' || { echo "FAIL description not in head"; F=1; }
  curl -s -H 'Cookie: usam-locale=ar' http://127.0.0.1:8787/docs | grep -q 'dir="rtl"' || { echo "FAIL arabic docs"; F=1; }
  node scripts/smoke-workerd.mjs http://127.0.0.1:8787 50 > /tmp/usam-smoke.log 2>&1 || { echo "FAIL smoke"; tail -5 /tmp/usam-smoke.log; F=1; }
  [ "$F" = 0 ]
}
usam_deploy() {
  if ! systemctl is-active --quiet usam || ! usam_check; then echo "STOP: live site not healthy before deploy, nothing changed"; return 1; fi
  sudo systemctl stop usam
  B=/home/ubuntu/usam-state-backup-$(date +%Y%m%d-%H%M)
  if ! { cp -a .wrangler/state "$B" && diff -rq .wrangler/state "$B"; }; then echo "STOP: state backup failed"; sudo systemctl start usam; return 1; fi
  echo "BACKUP-OK $B"
  git fetch origin && git checkout --detach "$NEW" && rm -rf dist .vinext && npm ci && npm ls wrangler workerd && npm run build && sudo systemctl start usam && sleep 8
  if usam_check; then echo "DEPLOY PASS $(git rev-parse --short HEAD) backup $B"; return 0; fi
  echo "DEPLOY FAILED, rolling back to $OLD"
  sudo systemctl stop usam
  mv .wrangler/state ".wrangler/state.failed-$(date +%s)" && cp -a "$B" .wrangler/state && diff -rq "$B" .wrangler/state
  git checkout --detach "$OLD" && rm -rf dist .vinext && npm ci && npm run build && sudo systemctl start usam && sleep 8
  if usam_check; then echo "ROLLBACK OK $(git rev-parse --short HEAD)"; else echo "ROLLBACK FAILED: restore the disk snapshot"; fi
  return 1
}
usam_deploy
```

Then open https://usamif.com, `/pricing`, `/changelog`, `/docs` in a browser (English and Arabic) and check the console has no red errors.

## 2. Switch CSP to enforce (after a deploy passed)

Evidence: with `CSP_MODE=enforce`, 84 pages in English and Arabic at 390 px and 1280 px (336 visits) had 0 violations, and the full e2e suite passed apart from tests that need the CI admin token.

```
cd /home/ubuntu/usam
V=/home/ubuntu/.usam/dev.vars
VB="$V.bak-$(date +%Y%m%d-%H%M)"
usam_csp() {
  cp -a "$V" "$VB" || { echo "STOP: could not back up dev.vars"; return 1; }
  if grep -q '^CSP_MODE=' "$V"; then sed -i 's/^CSP_MODE=.*/CSP_MODE=enforce/' "$V"; else echo 'CSP_MODE=enforce' >> "$V"; fi
  sudo systemctl restart usam && sleep 8
  H=$(curl -sI http://127.0.0.1:8787/)
  if echo "$H" | grep -qi '^content-security-policy:' && ! echo "$H" | grep -qi '^content-security-policy-report-only:' && usam_check; then echo "CSP-ENFORCE-ON"; return 0; fi
  echo "CSP FAILED, restoring report-only"; cp -a "$VB" "$V" && sudo systemctl restart usam && sleep 8
  curl -sI http://127.0.0.1:8787/ | grep -i '^content-security-policy'
  return 1
}
usam_csp
```

`usam_check` comes from block 1 (paste block 1's function first if this is a new shell). After CSP-ENFORCE-ON, open the site in a browser; the console must show no "Refused to" lines. To undo later: `cp -a "$VB" "$V" && sudo systemctl restart usam`.

## 3. Safe server reboot

1. Disk snapshot (section 0).
2. Check that the service starts at boot: `systemctl is-enabled usam` must print `enabled`. If not: `sudo systemctl enable usam`.
3. `sudo reboot`, wait about two minutes, log in again.
4. After the reboot:

```
cd /home/ubuntu/usam
systemctl status usam --no-pager | head -5
uptime
```

Then paste block 1's `usam_check` function and run `usam_check && echo REBOOT-OK`. If it fails: `sudo systemctl restart usam`, run it again; if it still fails, restore the disk snapshot.
