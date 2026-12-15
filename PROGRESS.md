# PROGRESS (landing, usamif.com)

Integration branch: `landing/chore-overnight-integration` (one PR to main; the owner merges it).
Live on the server: PR 102 (checked 2026-12-15). Main: b6f173b (PR 103, not deployed yet).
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
| C20 | Arabic Docs mobile score 90 | 🟡 | PR 103 merged (font preloads removed, A/B mean 80.5 to 84.3); waits for deploy and a live re-measure |
| C21 | Pricing page wording matches the price cards | 🟡 | PR 103 merged, waits for deploy |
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
| R13c | Policy text editing | ❌ | |
| R14 | Landing CMS, feature registry, product registry | ❌ | large |
| R15 | MFA key rotation tool | ✅ | branch landing/feat-mfa-key-rotation, on integration. `scripts/rotate-mfa-key.mjs` (`--check` reads only; rotation asks to type "rotate"): re-encrypts every TOTP secret for `USAM_MFA_ENCRYPTION_KEY_NEXT`, all or nothing; deletes backup codes (one-way hashes); one audit row `staff:mfa-key-rotate`; keys only from the vars file or env. Runbook `docs/staff-mfa-key-rotation.md`. Checked: 1451 unit tests, new test on real SQLite (6 cases, including: app-made secrets decrypt with the new key and give the same TOTP codes, one bad secret changes nothing, wrong audit key changes nothing), full CLI run on a fresh database (check, refused confirm, rotate, check with new and old key, audit chain intact) |
| R16 | Second approver for sensitive actions | ⛔ | rule: only when staff count passes 3 |
| R17 | vitest 2 to 5 (dev only); vinext beta.5 to 1.4 (runtime) | ✅ vitest / ⛔ vinext | branch landing/chore-vitest-5, on integration. vitest 2.1.9 to 5.1.2 (released 2026-11-25, more than 7 days old, supports Vite 8). Lockfile check: wrangler 4.92.0, miniflare 4.20260515.0, workerd 1.20260515.1, vinext, vite 8.0.13, react 19.2.9, next 16.4.6 unchanged; only the old vitest tree (vite-node, its esbuild, rollup, webpack, tinypool) left. All 1455 tests pass on vitest 5, tsc 0, lint 0 errors, build ok. npm audit: 21 to 17 (critical 3 to 1, the last is cross-spawn, dev only); `npm audit --omit=dev` = 0. vinext stays: it is the runtime, needs the state-copy test (R22) |
| R18 | Retire the shared admin token | ✅ (switch) / ⛔ (date) | branch landing/feat-retire-admin-token, on integration. `USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD`: token works through that UTC day, refused (403, logged as token_retired) from the next; unset = unchanged; a bad value counts as retired. Documented in README and .env.example. Checked: 1445 unit tests, new test (7 cases), live runtime (2020-01-01 gives 403, unset gives 200). The date itself is the owner's choice (Needs from me) |
| R19 | Goal hand-off level and hours fields | ✅ | decision: not sent (owner may change) |
| R20 | Review lows (plan rows 70, 72 to 90) | 🟡 | Done on branch landing/test-review-lows (on integration). Row 84: og:url per page (PR 102); the link check now needs an h1 and no error text; the no-JS check needs description and canonical in head; noindex on 404 and the sitemap/robots checks were already in place. Row 85 (Explore search): stale answers dropped (abort + sequence), result count announced, 2-letter minimum, 100-character cap on box and API. Row 86 (waitlist): only the waitlist index clash counts as a repeat; tests prove non-ASCII e-mails never reach storage, so the lookup and index cannot disagree. Row 81 (nav): phone menu closes on focus-out, current page underlined, skip target clears the header, Arabic nav 14px at 1081 to 1279 px (no overflow measured). Each has a test. Still open: the smaller lows in rows 70, 72 to 80, 82, 83, 87, 89, 90 (mostly test-quality items) |
| R21 | Stale plan rows | ✅ | 11 PRS rows (19, 25, 27, 28, 38, 40, 41, 42, 60, L-A2b, LND-UI-01b) marked merged, each with the file that proves it; DEPLOY_BATCH.md gets an "out of date" note above its old live lines (both are local plan files, not in git). `docs/closeout/REMAINING.md` now points here |
| R22-R31, R33 | Runtime advisories, branch protection, backups and staging, off-server copies, legal sign-off, SSO, email provider, AI spend, product APIs, wallet, acceptance list | ⛔ | need access, money, counsel or other teams |
| R34 | Account and pricing facts per product | 🟡 | Freelancing, Languages, Communities published; Edu, Jobs, Kids have none |
| R35-R37, R39, R41-R45 | Owner decisions (AI label, waitlist, colours, claim numbers, copy email, nav 3b, roles, Daleel provider, domains) | ⛔ | defaults in place, listed under Needs from me |

## C. Count

Recounted after each task.

## Needs from me

- Deploy: the integration PR adds database migration 0010. The deploy block applies it (after the state backup). Nothing else to set.
- R18: pick the day the shared admin token stops working. Before that, make sure every person who uses the admin area has a staff account with MFA. Then add `USAM_BREAK_GLASS_UNTIL=YYYY-MM-DD` to `/home/ubuntu/.usam/dev.vars` and restart `usam`. Leave it out to keep the token. Note: CI e2e uses its own token and never reads this file.

## Decisions I made

- Each task on its own `landing/<type>-<name>` branch, merged into `landing/chore-overnight-integration` after build, lint and tests pass. One PR from it to main; the owner merges it. Nothing is deployed by me.
- R12: the assignee is a staff id with no foreign key (SQLite cannot add one with ALTER TABLE); the route only accepts an active staff id. A Lead Inbox agent may assign (the role list already had `leads:assign`). The picker shows id and display name only, to anyone with `leads:view`. The CSV export gains an `assignedStaffId` column and follows the same filter as the screen.
- R13a: an earlier review (PR 44) said the privacy list must not return the assignee or the staff note. I kept that rule, so on the screen both fields are write-only: a filled field replaces the saved value, an empty one leaves it. The audit entry records whether the note changed, never its text. All write actions use the one `privacy_requests:answer` permission (assign and close are held by exactly the same roles today, so splitting them would change nothing).
- R15: backup codes are deleted on rotation, not kept. They are keyed one-way hashes, so they cannot be moved to a new key, and keeping them would leave them tied to the old key. Staff keep their authenticator app and make new codes after the next sign-in. The tool does not write the vars file: the owner swaps the key line by hand (runbook step 6), so a secret never passes through a command line.
- R13b: a retry only re-queues; it never sends from the request. Sending stays with the worker, so the webhook rules and backoff stay in one place. `outbox:retry` became an audited write, so the batch run route now writes its own required entry (before: a generic one).

## Deploy commands

(added when a milestone is finished)
