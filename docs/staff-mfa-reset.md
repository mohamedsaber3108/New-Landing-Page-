# Reset one staff member's two-step sign-in (MFA)

Tool: `scripts/reset-staff-mfa.mjs` (L-A1d). It replaces the by-hand SQL steps in the old runbook.

## When to use it

Only when a staff member has lost their phone AND all ten backup codes, so they cannot sign in. If they still have one backup code, they sign in with it and make new codes on the staff home page; no reset is needed.

## Who approves

Only the owner approves a reset. The person asking for it never approves their own reset.

## What it changes, and what it does not

- Clears the stored MFA secret, the enabled time and the last used code step.
- Clears failed sign-in tries and any lock.
- Removes that person's backup codes and ends all their sessions (they are signed out everywhere).
- Writes one audit entry, `staff:mfa-reset`, with the staff id, counts before and after, and the reason. No e-mail goes in it.
- Does NOT change the passphrase. So a stolen passphrase plus a convincing phone call is the whole attack: the identity check below is the guard.

## Steps (on the server, from /home/ubuntu/usam)

1. Identity check: call the person back on a phone number already on file (not a number given in the request). Confirm who they are and that they asked for this. Write the date, the staff e-mail and the reason in the deploy log (not in the tool).
2. Stop the service: `sudo systemctl stop usam`
3. Back up the whole state, then check the copy:
   - `sudo cp -a /home/ubuntu/usam/.wrangler/state /home/ubuntu/usam-state-before-mfa-reset`
   - `sudo diff -rq /home/ubuntu/usam/.wrangler/state /home/ubuntu/usam-state-before-mfa-reset` (must print nothing)
4. Run the tool. The reason is short, with no names or phone numbers (it shows in the process list):
   - `node scripts/reset-staff-mfa.mjs --email person@example.com --reason "lost phone and codes, checked by call back"`
   - It prints the staff id, name, role and MFA state, then asks you to type the e-mail again. A different answer changes nothing.
   - It needs USAM_AUDIT_HMAC_KEY (env or ~/.usam/dev.vars). With no key, or a key that does not match the newest audit row, it changes nothing.
5. Start the service: `sudo systemctl start usam`, wait 20 seconds.
6. Tell the person: sign in at /admin with the same passphrase, then set up two-step sign-in again and save the ten new backup codes.
7. Last step: check the audit chain: `node scripts/audit-verify.mjs` (exit 0 = intact). Any other result: stop and tell the Server Manager.

## Undo

If the wrong person was reset: stop the service and restore the backup from step 3 (`sudo mv` the current state folder aside, `sudo cp -a` the backup back, start the service), or simply have that person enrol again. The audit row stays and is correct either way.
