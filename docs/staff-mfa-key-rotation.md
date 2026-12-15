# Change the staff MFA key (USAM_MFA_ENCRYPTION_KEY)

Tool: `scripts/rotate-mfa-key.mjs` (R15). Use it when the key may have leaked, when someone who knew it leaves, or once a year.

## What changes for staff

- Their authenticator app keeps working. The same six-digit codes are accepted.
- Their backup codes stop working. These are one-way hashes made with the key, so they cannot move to a new key. After the next sign-in, each person makes new codes on the staff home page.
- Nobody is signed out.

## What the tool does (all or nothing)

1. Decrypts every stored MFA secret with the key in use and encrypts it again with the new key. If even one secret does not decrypt, nothing changes.
2. Deletes all backup codes.
3. Writes one audit entry, `staff:mfa-key-rotate`, with the counts and the reason. No key, secret or e-mail goes in it.

## Steps (on the server, from /home/ubuntu/usam)

1. Make a new key. It must be different from the current one and 32 or more characters:

```
openssl rand -hex 32
```

2. Add it to `/home/ubuntu/.usam/dev.vars` as a NEW line. Keep the current `USAM_MFA_ENCRYPTION_KEY` line as it is:

```
USAM_MFA_ENCRYPTION_KEY_NEXT=<the new value>
```

3. Check, without changing anything. It must say `0 unreadable` (exit 0):

```
node scripts/rotate-mfa-key.mjs --check
```

4. Stop the service and back up the state:

```
sudo systemctl stop usam
B=/home/ubuntu/usam-state-before-mfa-key-$(date +%Y%m%d-%H%M)
cp -a /home/ubuntu/usam/.wrangler/state "$B" && diff -rq /home/ubuntu/usam/.wrangler/state "$B" && echo BACKUP-OK "$B"
```

5. Run it. Type `rotate` when asked. The reason is short, with no names:

```
node scripts/rotate-mfa-key.mjs --reason "yearly key change"
```

6. In `/home/ubuntu/.usam/dev.vars`: put the new value on the `USAM_MFA_ENCRYPTION_KEY=` line and delete the `USAM_MFA_ENCRYPTION_KEY_NEXT=` line.

7. Start, then check:

```
sudo systemctl start usam
node scripts/rotate-mfa-key.mjs --check
node scripts/audit-verify.mjs
```

The check must say `0 unreadable`, and the audit check must end with exit 0.

8. Tell staff to make new backup codes after their next sign-in.

## If something goes wrong

- The tool stops with "Nothing changed": fix what it names and run it again.
- MFA sign-in fails after the start: the vars file still has the old key on `USAM_MFA_ENCRYPTION_KEY`. Put the new one there and restart.
- To undo the whole change: stop the service, copy the backup from step 4 back over `.wrangler/state`, put the OLD key back on `USAM_MFA_ENCRYPTION_KEY`, then start.
