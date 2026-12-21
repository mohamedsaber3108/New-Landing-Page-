# PROGRESS (landing, usamif.com)

## Morning summary (2026-12-15)

**Done overnight** (each on its own branch, merged into `landing/chore-overnight-integration`, PR #104, not merged to main, nothing deployed):
- `DEPLOY.md` at the repo root: every deploy step in order, copy-paste ready, with backup, migrations, checks, automatic rollback and undo.
- R14 with the proposed defaults: site switches (migration 0012), product registry card, editable FAQ text (migration 0013).
- R12 lead assignment (migration 0010), R13a privacy request actions, R13b outbox retry, R13c policy text drafts (migration 0011), R15 MFA key rotation tool, R18 admin token retirement switch, R21 records, and most of R20 (six rounds: Explore search, waitlist, navigation, link and no-JS checks, palette, toasts, header and reduced-motion e2e, idempotency and audit lows).
- R17 vitest 5 (dev only) is done: [PR #105](https://github.com/mohamedsaber3108/New-Landing-Page-/pull/105) into the integration branch, all 6 CI checks green on the x64 runner. The arm64 lock had left out two packages the x64 `npm ci` expects (webpack, a peer of react-server-dom-webpack, now a dev pin; ajv-formats 2.1.1 at the root, an optional peer of @hookform/resolvers).
- One CI-only regression from R12 (two status lines per lead card) was found in CI, reproduced locally with the full CI setup, and fixed.
- One CI-only regression from R14c was found in the axe job: the info pages imported the FAQ store, which needs the Workers runtime, so the plain Node server in that job answered 500 on every info page. The store now loads lazily with a fallback to the built-in text (branch landing/fix-faq-page-node-import). The axe script run locally on a server with no database: 0 violations, language check passes.

**Not done:** the rest of R20 (listed in its row; row 82 needs a CI workflow change, which I may not make).

**Blocked on you:** see "Needs from me".

**Checks on the integration branch:** unit tests 1591 passed (full run, vitest 5), tsc 0, lint 0 errors, build ok. CI on PR #104: all 6 checks green at 241b40c (read live 2026-12-15). At 5b3e0c3 the axe job failed (the R14c regression above); at f8fa5ca axe was green but one admin e2e failed (round 4 put a second status line inside `<main>`; fixed on branch landing/fix-palette-note-outside-main). Locally with the full CI setup: all admin e2e pass; the only local failure left is the known Arabic home CLS at 360 px, which passes in CI. The CI result for the head commit is read live from PR #104.

**Deploy:** done 2026-12-21 (see the line below). Next deploy: merge the PR, then follow `DEPLOY.md` at the repo root (one deploy block with backup, migrations, checks and automatic rollback; live check; undo; owner-only steps).

Integration branch: `landing/chore-overnight-integration` (one PR to main; the owner merges it).
Live on the server: `798b765` (deployed by the owner 2026-12-21 14:33 UTC; no new migrations, 0010 to 0013 were skipped as already applied; deploy check and live check passed; backup `/home/ubuntu/usam-state-backup-20261221-1433`). Main: `798b765`. Before that: `3686f1a` (2026-12-16).
Sources: this chat, `docs/closeout/REMAINING.md` (R-items), `.usam-ops/plan/PRS.md` rows.

Legend: ✅ done (merged or on the integration branch, build + lint + tests pass, checked) · 🟡 in progress · ❌ not started · ⛔ blocked (needs the owner or an outside party)

## Overall

- Tasks from this chat: see section A.
- Backlog (REMAINING.md): see section B.
- Overall % is recounted after every task (section C).

## A. Tasks from this chat

| # | Task | Status | Proof |
|---|---|---|---|
| C1 | X0 Linear docs and footer report | ✅ | report in chat |
| C2 | F0 inventory and decisions | ✅ | chat |
| C3 | Footer, PWA, USAM Languages (PR 96) | ✅ | live |
| C4 | Social links LinkedIn, Facebook, Instagram | ✅ | live footer |
| C5 | F2 corrections (spelling, 768 px, install button, offline, CSP proof) | ✅ | PR 96, live |
| C6 | Remove crew folder, Arabic name | ✅ | PR 96 |
| C7 | Arabic brand spelling يوزام everywhere | ✅ | 98 lines in 17 files, live |
| C8 | D0 Docs report | ✅ | chat |
| C9 | Docs shell (PR 97) | ✅ | live /docs |
| C10 | D2 to D6: content build, pages, search, footer and sitemap, audit | ✅ | live |
| C11 | M0 to M5 preview pages (PR 98) | ✅ | built, then removed by decision (C16) |
| C12 | Hide TODO text outside dev (PR 99, 100) | ✅ | live, e2e no-todo |
| C13 | Docs content v2, Communities, Daleel, prices (PR 101) | ✅ | live, 55 pages per language |
| C14 | Docs Sign up and Learn links (PR 102) | ✅ | live |
| C15 | Prices for Edu, Jobs, Kids | ✅ | no published prices: link to each pricing page (decision) |
| C16 | Preview pages: final decision (removed, 404) | ✅ | live |
| C17 | 16 audit docs under docs/ | ✅ | PR 102 |
| C18 | SEO: metadata in head, own title per page | ✅ | live, Lighthouse SEO 100 |
| C19 | CSP enforce | ✅ | live header is content-security-policy (not report-only) |
| C20 | Arabic Docs mobile score 90 | ✅ closed by the owner | Owner decision 2026-12-20: Arabic fonts stay as they are, C20 is closed at the current level (live median 89 on 2026-12-16; local tests showed no font change that helps without changing the look). The CSS split in PR #111 stays as a small safe gain |
| C21 | Pricing page wording matches the price cards | ✅ | live since the 2026-12-16 deploy (`/pricing` answers 200) |
| C22 | Server reboot | ⛔ | only the owner can run it (steps in Deploy commands) |

## B. Backlog from docs/closeout/REMAINING.md

| # | Task | Status | Note |
|---|---|---|---|
| R3 | Owner browser checks (admin tabs, Super Admin MFA sign-in, canonicals) | ⛔ | owner check |
| R4 | CSP enforce | ✅ | live |
| R7 | Smoke and screenshot tests (PR 90) | ✅ | merged |
| R8-R11 | Superseded branches | ✅ | content already in main, nothing left |
| R12 | Leads: assignee | ✅ | branch landing/feat-lead-assignee, on integration. Migration 0010 (column + index, down file). Audited `PATCH /api/v1/admin/leads/assign`, picker `GET` (active staff only), `?assignee=` filter on list and CSV export, screen form EN/AR. Checked: 1407 unit tests, new route test (14 cases), real SQLite up/down/up, live API on the local runtime (assign, filter, 422 for unknown staff, unassign, 401 without token, 2 audit rows), browser test with axe |
| R13a | Privacy requests: write actions in the admin screen | ✅ | branch landing/feat-privacy-actions, on integration. PATCH is now an audited write (entry first, race guard on status, 409 on a lost race); the workflow rules moved to `lib/privacy-workflow.ts` (server and screen share them); new guard: the identity check cannot be removed once a request is being actioned. Screen: move status (only allowed moves), identity check, set who handles it, staff note. Checked: 1420 unit tests, new route test (13 cases), live runtime (422 gate, 409 skip, list hides assignee and note, 2 audit entries, note text not in the log), browser test with axe |
| R13b | Outbox: retry a failed or dead event | ✅ | branch landing/feat-outbox-retry, on integration. Audited `POST /api/v1/admin/outbox/retry {id}`: only dead_letter or failed events, back to pending with attempts 0, due now; race guard; the next worker run sends it. The batch run route now writes its own required audit entry. Screen: "Try sending again" button EN/AR. Checked: 1438 unit tests, new route test (9 cases), live runtime (200, then 409 twice, row pending/0 with the last error kept, 1 audit entry), browser test with axe |
| R13c | Policy text editing | ✅ | branch landing/feat-policy-drafts, on integration. Migration 0011 `policy_drafts` (one draft per policy and language, down file). `GET/PUT/DELETE /api/v1/admin/policies/draft`: save and discard are audited writes (letters-only fingerprint in the log, never the text); the built-in sections must stay in order, only text changes. `POST /api/v1/admin/policies` with `fromDraft` (Super Admin, step-up) publishes the draft (pending marks kept) and removes it. Editor screen EN/AR. Checked: 1491 unit tests, new test (10 cases), real SQLite up/down/up, live runtime (draft private, then live after publish, draft removed, audit rows without text), browser test with axe |
| R14 | Landing CMS, feature registry, product registry | ✅ (owner kept the defaults 2026-12-20) | Built with the defaults I proposed, owner may change. R14a site switches (branch landing/feat-site-flags, migration 0012): fixed list in `lib/flags.ts` (first switch: the Install app button), public `GET /api/v1/flags` (defaults on any error, cached 60 s), Super Admin change with step-up, reason and audit; live check on the runtime. R14b product registry (branch landing/feat-product-registry): read-only card on System health with site, account, pricing page and check date, "check due" after 90 days. R14c FAQ text (branch landing/feat-faq-content, migration 0013): Admin saves drafts, Super Admin publishes or resets (step-up, audited, fingerprint only); `/faq` and `/api/v1/faqs` serve the published text; live check: published Arabic text shown in the server HTML, English unchanged, reset works. No Content Manager role was added (that is your decision); Admin does that job today. 1570 unit tests, admin e2e with axe |
| R15 | MFA key rotation tool | ✅ | branch landing/feat-mfa-key-rotation, on integration. `scripts/rotate-mfa-key.mjs` (`--check` reads only; rotation asks to type "rotate"): re-encrypts every TOTP secret for `USAM_MFA_ENCRYPTION_KEY_NEXT`, all or nothing; deletes backup codes (one-way hashes); one audit row `staff:mfa-key-rotate`; keys only from the vars file or env. Runbook `docs/staff-mfa-key-rotation.md`. Checked: 1451 unit tests, new test on real SQLite (6 cases, including: app-made secrets decrypt with the new key and give the same TOTP codes, one bad secret changes nothing, wrong audit key changes nothing), full CLI run on a fresh database (check, refused confirm, rotate, check with new and old key, audit chain intact) |
| R16 | Second approver for sensitive actions | ⛔ | rule: only when staff count passes 3 |
| R17 | vitest 2 to 5 (dev only); vinext beta.5 to 1.4 (runtime) | ✅ (vitest) | vitest 5.1.2, branch landing/chore-vitest5-lock, [PR #105](https://github.com/mohamedsaber3108/New-Landing-Page-/pull/105), merged into integration. The first lock made on this arm64 host failed `npm ci` on the x64 runner twice (missing webpack, then ajv-formats 2.1.1). Fix: webpack 5.113.0 as a dev pin (react-server-dom-webpack needs it as a peer) and ajv-formats 2.1.1 kept at the root of the lock as before. CI on PR #105: all 6 checks green. 1577 unit tests. Dev only: nothing in the deployed server changes. vinext stays: runtime, needs the state-copy test (R22) |
| R18 | Retire the shared admin token | ✅ (switch kept) / no date yet (owner 2026-12-20) | branch landing/feat-retire-admin-token, on integration. `USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD`: token works through that UTC day, refused (403, logged as token_retired) from the next; unset = unchanged; a bad value counts as retired. Documented in README and .env.example. Checked: 1445 unit tests, new test (7 cases), live runtime (2020-01-01 gives 403, unset gives 200). The date itself is the owner's choice (Needs from me) |
| R19 | Goal hand-off level and hours fields | ✅ | decision: not sent (owner may change) |
| R20 | Review lows (plan rows 70, 72 to 90) | 🟡 | Done on branch landing/test-review-lows (on integration). Row 84: og:url per page (PR 102); the link check now needs an h1 and no error text; the no-JS check needs description and canonical in head; noindex on 404 and the sitemap/robots checks were already in place. Row 85 (Explore search): stale answers dropped (abort + sequence), result count announced, 2-letter minimum, 100-character cap on box and API. Row 86 (waitlist): only the waitlist index clash counts as a repeat; tests prove non-ASCII e-mails never reach storage, so the lookup and index cannot disagree. Row 81 (nav): phone menu closes on focus-out, current page underlined, skip target clears the header, Arabic nav 14px at 1081 to 1279 px (no overflow measured). Each has a test. Round 2 (branch landing/fix-review-lows-2, on integration): row 85 lows done; row 87 invalid review date shown as given; row 75 an error toast is never pushed out by newer success toasts; row 73 Arabic alef maqsura and ta marbuta fold in the palette, Mac Ctrl+K in a text field is left to the system; row 72 control characters in a reason become a space (screen and server); row 76 forced-colors hides the decorative backgrounds; row 77 the phone menu starts at the header edge (measured at 390 and 900 px); row 89 focus goes to the first invalid field. 1497 unit tests, 51 e2e (nav, workflows, admin, link check). Still open: test-quality lows (rendered tests instead of source-text tests, extra e2e checks) in rows 70, 74, 79, 82, 83, 90, and small UX lows in rows 73 (announce the picked section), 75 (focus after Close), 89 (slow-write notes). Round 3 (branch landing/fix-review-lows-3, on integration): row 73 the tour shows once per tab when storage is blocked; row 72 staff Cancel returns focus to the button that opened it; row 75 no toast after sign-out. 1497 unit tests, admin e2e 8 passed (3 need the CI passphrase). Round 4 (branch landing/fix-review-lows-4, on integration): row 73 the palette announces the section it opened; row 75 Close on a toast returns focus to where it was (or the main area); row 71, 77 and 79 new e2e checks (`e2e/review-lows.spec.mjs`: header and phone menu, reduced motion stops animation). 1570 unit tests, 10 targeted e2e passed. CI found that the palette note made a second status line inside `<main>`; it now sits outside `<main>` like the toast regions, and the toast focus check waits for the next tick. Round 5 (branch landing/test-review-lows-5, on integration): row 70 (PR 34 lows) L2 a double click sends one PATCH (ref guard), L5 Arabic saved note isolates the reference, L6 Save on the same status says so and sends nothing (e2e), L7 already covered by the staff route tests and S-11, L4 the conflict text already says to show the list again, L1 by design; row 74 select keeps a caller's aria-describedby, PR template no longer repeats the adoption lines, dialog Tab trap and Escape were already in e2e; row 83 the .state-art box follows --state-art-size; row 89 English 409 shows the plain hint once, field errors get a sign that is not colour alone; row 90 overview card render test replaces the source regex, S-04 one test per role, S-07 for every card, e2e S-03 checks the body is only the error, doc ID note. 1577 unit tests; full e2e locally 271 passed, 1 known local-only CLS. Round 6 (branch landing/fix-review-lows-6, on integration): row 70 L3 a lost race shows as one failed try in the audit viewer; row 89 tests for the 60 s slow-write window, same-hash slow original, complete() retry, no log when complete() updates 0 rows, contact-form key rotation after a 409, unreadable expiresAt stays stuck; row 83 art alignment at 360 px EN/AR and dedicated success-state e2e (contact, enterprise, government), less brittle render tests. Checked: 1590 unit tests; targeted e2e 53 passed (new art spec, admin, workflows, security headers, state, status, logo); the long full run passed 245 before the local workerd server crashed (a local runner problem, not a test failure), and every affected group passed on rerun. Round 7 (branch landing/fix-review-lows-7, on integration): row 84 X-Real-IP note in the no-JS and link checks (sitemap <loc> hosts and the exact robots Sitemap line were already checked), row 86 a test proves no public route reads a lead by reference, row 87 unknown account and pricing are one line (snapshots updated on purpose), the new-tab note and invalid-day handling were already fixed, the Arabic card test runs with a product URL, and staleness is flagged in the admin product registry (R14b). Checked: 1591 unit tests, build and types. Round 8 (branch landing/fix-review-lows-8, [PR #108](https://github.com/mohamedsaber3108/New-Landing-Page-/pull/108), open, CI pending): PR 35 lows: a 403 reads as no permission (Overview, Leads, Audit, Outbox), a late answer after leaving a screen does nothing, a filter changed but not applied says so (Leads, Audit, Outbox; e2e checks it). 1597 unit tests, admin e2e 15 passed. Still open: row 82 (needs a CI workflow change, forbidden), the no-JS wiring source greps, the PR 35 lows (403 wording, cancel on unmount, filter-applied hint, unknown action label), row 86 retention (owner), and row 85 extra tests only if a real gap is found. |
| R47 | Staff passphrase reset tool | ✅ | [PR #107](https://github.com/mohamedsaber3108/New-Landing-Page-/pull/107), merged and deployed (2026-12-21): `scripts/reset-staff-passphrase.mjs`, audited as `staff:passphrase-reset`, one transaction, clears the lock, ends sessions, MFA unchanged. Runbook `docs/staff-passphrase-reset.md`. 5 tests on real SQLite. Why: the first staff accounts were made with a passphrase typed on the wrong keyboard layout and nothing could change it |
| R21 | Stale plan rows | ✅ | 11 PRS rows (19, 25, 27, 28, 38, 40, 41, 42, 60, L-A2b, LND-UI-01b) marked merged, each with the file that proves it; DEPLOY_BATCH.md gets an "out of date" note above its old live lines (both are local plan files, not in git). `docs/closeout/REMAINING.md` now points here |
| R22-R31, R33 | Runtime advisories, branch protection, backups and staging, off-server copies, legal sign-off, SSO, email provider, AI spend, product APIs, wallet, acceptance list | ⛔ | need access, money, counsel or other teams |
| R34 | Account and pricing facts per product | 🟡 | Freelancing, Languages, Communities published; Edu, Jobs, Kids have none |
| R35-R37, R39, R41-R45 | Owner decisions (AI label, waitlist, colours, claim numbers, copy email, nav 3b, roles, Daleel provider, domains) | ⛔ | defaults in place, listed under Needs from me |

## C. Count (2026-12-15 morning)

- This chat (C1 to C22): 21 ✅ (C20 closed by the owner, C21 live), 1 ⛔ (C22 reboot). 95%.
- Backlog buildable items (R12, R13a, R13b, R13c, R14, R15, R17 vitest, R18 switch, R19, R20, R21): 10 ✅, 1 🟡 (R20, a short list of lows left). 91% done, about 96% counting the finished parts of R20.
- Whole backlog list (all rows, including blocked and owner decisions): 20 ✅ of 42 rows; R20 🟡; the rest are ⛔ (owner, access, money or other teams).

## Needs from me

- **Sign-in:** the owner's staff account `msaber@usamif.com` exists but its passphrase was typed on the wrong keyboard layout. Fix: run `scripts/reset-staff-passphrase.mjs` on the server (`docs/staff-passphrase-reset.md`). Two other test accounts were created by mistake (one with a placeholder e-mail, one with `mohammedmoamed6@gmail.com`): disable them from the Staff tab after signing in.
- **Reboot:** the server shows `System restart required`; snapshot first (step 6 of `DEPLOY.md`).
- **Issue #113:** CI e2e test server crashes now and then (connection refused); a record, not a fix. Its text has two small inaccuracies (the local crash was seen once, on 2026-12-16; no exact run count).

- **Owner decisions 2026-12-20:** R12, R13a, R13b, R13c, R14a, R14b, R14c and R15 stay as built. R18: keep the switch, no date yet. Public product cards no longer show the "Checked against USAM records" date (EN and AR); the date stays in the admin product registry (R14b); legal pages keep "Last updated". Arabic fonts: no change, C20 closed. The remaining 26 corners of 10, 12 or 16px in `app/globals.css` and `app/research-landing.css` now use `var(--radius)` (18px); round buttons and pills stay round.

- R14 decisions (built with these defaults; tell me to change any): editable text = the FAQ first (footer and product cards can follow the same pattern); no Content Manager role yet, Admin saves drafts and Super Admin publishes; one site switch so far, the Install app button.

- C22: server reboot when convenient (steps in `docs/DEPLOYMENT_AND_ROLLBACK_GUIDE.md`, section 3).
- R13c: only publish policy text that counsel approved (R26). The editor saves drafts; publishing stays with the Super Admin.
- R15: when you want to change the MFA key, follow `docs/staff-mfa-key-rotation.md`. Staff then make new backup codes.
- Owner decisions still open (defaults in place): R35 AI label wording, R36 waitlist placement and retention period, R37 colours, R39 claim numbers, R41 copy e-mail and mail provider, R42 nav 3b, R43 extra roles, R44 Daleel provider, R45 product domains, R34 prices for Edu, Jobs, Kids.
- Blocked on access or money: R22 runtime upgrades (state-copy test on x86_64), R23 branch protection, R24 to R31, R33.

- Deploy: the integration PR adds database migration 0010. The deploy block applies it (after the state backup). Nothing else to set.
- R18: pick the day the shared admin token stops working. Before that, make sure every person who uses the admin area has a staff account with MFA. Then add `USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD` to `/home/ubuntu/.usam/dev.vars` and restart `usam`. Leave it out to keep the token. Note: CI e2e uses its own token and never reads this file.

## Decisions I made

- Each task on its own `landing/<type>-<name>` branch, merged into `landing/chore-overnight-integration` after build, lint and tests pass. One PR from it to main; the owner merges it. Nothing is deployed by me.
- R12: the assignee is a staff id with no foreign key (SQLite cannot add one with ALTER TABLE); the route only accepts an active staff id. A Lead Inbox agent may assign (the role list already had `leads:assign`). The picker shows id and display name only, to anyone with `leads:view`. The CSV export gains an `assignedStaffId` column and follows the same filter as the screen.
- R13a: an earlier review (PR 44) said the privacy list must not return the assignee or the staff note. I kept that rule, so on the screen both fields are write-only: a filled field replaces the saved value, an empty one leaves it. The audit entry records whether the note changed, never its text. All write actions use the one `privacy_requests:answer` permission (assign and close are held by exactly the same roles today, so splitting them would change nothing).
- R15: backup codes are deleted on rotation, not kept. They are keyed one-way hashes, so they cannot be moved to a new key, and keeping them would leave them tied to the old key. Staff keep their authenticator app and make new codes after the next sign-in. The tool does not write the vars file: the owner swaps the key line by hand (runbook step 6), so a secret never passes through a command line.
- R13b: a retry only re-queues; it never sends from the request. Sending stays with the worker, so the webhook rules and backoff stay in one place. `outbox:retry` became an audited write, so the batch run route now writes its own required entry (before: a generic one).

## Deploy commands

The one tested, copy-paste deploy block is `DEPLOY.md` at the repo root (SSH, env check, pull, install, build, migrations 0010 to 0013, restart, live check, automatic rollback and undo). Do not use an older copy: this file no longer repeats it, so the two cannot drift apart.
