# Reset a staff passphrase (server tool)

Use when a staff member forgot the passphrase, or the account was made with the wrong keyboard layout. Only the owner approves and runs it. For a lost phone, use `docs/staff-mfa-reset.md` as well (this tool does not touch two-step sign-in).

## Before

1. The owner checks who is asking: call back on a number already on file, not one from the request.
2. EBS snapshot (EC2 console).
3. On the server: `cd /home/ubuntu/usam`

## Run

```
sudo systemctl stop usam
cp -a .wrangler/state /home/ubuntu/usam-state-backup-passphrase-$(date +%Y%m%d-%H%M)
node scripts/reset-staff-passphrase.mjs --email person@example.com --reason "forgot passphrase, checked by call"
sudo systemctl start usam
node scripts/audit-verify.mjs
```

- It asks for the e-mail again, then the new passphrase twice (14 characters or more, not shown). Use the English keyboard layout unless the passphrase is meant to be Arabic.
- It stores the new passphrase, clears failed tries and any lock, ends the person's sessions, and writes one audit entry `staff:passphrase-reset` (no e-mail, no passphrase, no hash).
- `audit-verify.mjs` must exit 0.
- Tell the person the passphrase over a safe channel. They sign in at `/admin` and keep their two-step sign-in.

## Undo

Stop the service, restore the backup folder into `.wrangler/state`, start the service. The audit row stays and is correct either way.

## Not changed

Two-step sign-in (MFA), backup codes, the role, other accounts.
