# Landing (usamif.com) closeout checklist, 2026-12-05

| Item | Value | Evidence |
|---|---|---|
| Live sha | f41e530f6f0526c1ae0ca131f1d0e98367a80f63 ❓ | Recorded in DEPLOY_BATCH.md line 4 ("LIVE NOW 2026-12-02 14:05 UTC", owner deploy, RESULT 200, smoke PASS 250) and CHANGELOG_SINCE_START.md. No server read confirms it. The owner must run VERIFY_COMMANDS.md part 2. |
| Public check | https://usamif.com/ gives 200 HTML | chat-3, 2026-12-05 14:06 UTC. This proves the site is up, not which sha runs. |
| origin/main | fdf10ed45c628204f0c7647e930ca7b19a64fb3c (PR 89 merge) | `git rev-parse origin/main` in the worktree |
| Live to main | 157 commits, 46 PR merges (PR 44 to 89; 60 merge commits in all) not deployed | `git rev-list --count f41e530..origin/main` = 157; `merge-base --is-ancestor d553dc9 f41e530` exit 1 (PR 44 is NOT in live); `merge-base --is-ancestor 3d03cf1 f41e530` exit 0 (PR 28 is in live) |
| Date | 2026-12-05 | |

Marks: ✅ proven, ❌ no, ❓ unclear (reason given).
Deployed rule: ✅ only when the live sha includes the merge AND the live sha is confirmed. The live sha is unconfirmed, so no row is ✅ for Deployed. "in f41e530" means the merge is an ancestor of f41e530; it is ❓ until the owner confirms f41e530 is running.
Verified live rule: ✅ only for a check chat-3 or the owner ran. None is in my seed apart from the home page 200 above, so no row is ✅ for Verified live.
[W] = requested since 2026-11-27 (orders 016 to 019 and the closeout-era rows).
Counts at the end of this file. Matrix files in outputs/landing/ are stale in places (for example LM-NF-01 says "not started" but PR 48 is merged); this file follows `git log` and PRS.md.

## 1. Features

### 1a. Merged, ancestor of f41e530 (deploy recorded, not confirmed)
| Feature | Requested | Built | Merged to main | Deployed | Verified live | Notes |
|---|---|---|---|---|---|---|
| Early site: legal centre, mega-menu, Explore search, SEO sitemap, official address and email, print styles, no public draft labels | ✅ | ✅ | ✅ | ❓ | ❓ | Commits a4d2220, 3ef3d2e, 27009f0, 9346c97, f4dc096 (before PR numbers). In f41e530 by ancestry. Live sha unconfirmed. |
| CI, lint and types, e2e suite, admin auth tests, log redaction tests [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 3 (48da2b6), 5 (7fe6433), 12 (f601247), 13 (3ecc5a6), 16 (bb73290), 18 (0b01144). CI/test only, no user change. |
| Dependency security: next, react 19.2.9, wrangler [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 2 (6dae986), 17 (8e16c7f), 19 (c8fafad). 3d03cf1 (with PR 19 runtime) crashed workerd live on 2026-11-30; PR 31 (31b5a31) pinned the runtime back. Runtime advisories on wrangler/miniflare stay open (owner decision). |
| Rate limits on admin and public POST, env names doc [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 7 (93daedb), 9 (26ed0cb). Needs nginx X-Real-IP (done on server 2026-11-30 per record). |
| Lead notification webhook (id and type only) [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 10 (315c70f). Owner choice OD-05: webhook is the default taken. USAM_LEAD_NOTIFY_* must be set on the server; not checked. |
| Page language and direction on the server, copy split, browser Back fix [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 11 (a66a32b), 14 (8dac3e7), 24 (6b870b6). Back/Forward e2e is part of PR 24. |
| Staff accounts and 3 roles, staff MFA, audit log with hash chain, admin shell [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 15 (2539b33, migration 0005), 20 (7ed1b70, migration 0006, env USAM_MFA_ENCRYPTION_KEY), 22 (9e8499c, migration 0007, env USAM_AUDIT_HMAC_KEY), 23 (bb234f2). |
| Footer columns, shared USAM logo, package cards (no prices), full Arabic pass, scroll reveal [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 21 (e74221f), 25 (c961f64), 26 (352535d), 27 (27c2d6a), 28 (3d03cf1), 29 (6eafc2b). |
| Admin Overview, Leads list and status change, Audit viewer [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 32 (1fe99f6), 33 (d96cd43), 34 (454c1ab), 35 (6adf5d2). |
| Arabic fonts, security headers, identity-header fix, no dev shortcuts in build, PR template, status help, consent purposes doc, CSP with nonces (report-only) [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 36 (19aa273), 37 (0d0a5fc), 38 (10a5021), 39 (c2c3aec), 40 (4a84ff4), 41 (84c8919), 42 (266ce57), 43 (2ab4565). CSP_MODE stays unset (report-only). |
| 5-second home intro [W] | ✅ | ✅ | ✅ | ❓ | ❓ | PR 30 (f41e530). This merge is the recorded live sha. |

### 1b. Merged after f41e530 (PR 44 to 89): NOT deployed
Deployed is ❌ for every row here: f41e530 is not a descendant of these merges (PR 44 checked, exit 1; sheet DEPLOY_AUDIT_2026-12-04 section 2 lists all 46 as "Server: no"). Verified live is ❌ (not live to verify).
| Feature | Requested | Built | Merged to main | Deployed | Verified live | Notes |
|---|---|---|---|---|---|---|
| Admin Privacy requests and Consent tabs (read) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 44 (d553dc9), 45 (f35e91f). Write actions not built (see REMAINING). |
| MFA reset tool on the server [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 47 (106cdd3). Tool must be present and NOT run. Key rotation not built. |
| Goal hand-off links to products (from=usam, lang) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 48 (7bc5b3f). Level and hours not sent (default taken). |
| Notifications (outbox) tab and non-https webhook note [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 49 (43dbce1), 50 (c31b1f4). Retry action not built. |
| Policies tab: read, history, preview, publish, publisher = signed-in actor [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 51 (f414cff), 53 (51b18cc), 63 (05af475), 65 (89733dd). Editing the policy text is not built. |
| System health tab and API [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 52 (bada221), 54 (355ec88). |
| Staff management: list, disable/restore, role change, invite by one-time link, new link [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 55 (322e388), 56 (d2cb46c), 57 (433a95e), 58 (4f28ac7, migration 0008), 59 (98eb5c7), 61 (012fadd, test). Do not test on real accounts. |
| Leads CSV export with step-up, 10/hour limit, formula guard [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 60 (736a7fb), 62 (4078332), 64 (fbf433e). Counter is in memory: one server only. |
| Admin states kit, menu groups, env bar, dark mode, UI parts, toast [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 66 (8a162d1), 67 (6e2d577), 68 (02fb43e), 69 (2143f52), 72 (baca99d), 73 (09b2846). |
| Reason and preview before sensitive actions; Ctrl+K palette and tour [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 70 (135695c), 71 (05e4bf0). Second approver (staff > 3) not built. |
| Consent purpose catalogue doc and drift test [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 74 (90fa133). Doc and test only. Shared ids are a proposal for the owner. |
| Motion tokens, 72px blurred header, card glow, section backgrounds [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 75 (920f0a3), 76 (9f6fea2). Visible on the public site. |
| Accessibility pass (axe on main pages) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 77 (d15f37c). |
| Navigation audit and keyboard / screen reader fixes [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 78 (21ff037, doc), 79 (f18cfb3). Section 3b of the audit: defaults taken, not built. |
| Performance gate in CI (CLS blocking, Lighthouse report-only) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 80 (3a861c6). CI only. Mobile Lighthouse 0.63 vs budget 0.85. |
| State art (success tick, empty search) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 81 (0c2f174). SVG + CSS, not Lottie (default taken). |
| Canonical per page, no-JS render check, link check [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 82 (04c2800). og:url on info pages is still the home URL (PRS row 84, queued). |
| Explore: EN/AR synonyms, honest no-match [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 83 (dd6599c). |
| Waitlist as a lead type (API only, no form on any page) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 84 (28f8d1c, migration 0009 unique index). Run the duplicate check first. |
| Product destination cards, enquiry form review note, idempotency fix [W] | ✅ | ✅ | ✅ | ❌ | ❌ | PR 85 (3ba1266), 86 (0198be0), 88 (5ca4fc8). Cards say "check inside the product", no prices, until the owner gives facts. |
| AI rules doc and admin acceptance tests (14 scenarios) [W] | ✅ | ✅ | ✅ | ❌ | n/a | PR 87 (ec9d52e), 89 (fdf10ed). No site change. |
| Docs: "f41e530 is live" note [W] | ✅ | ✅ | ✅ | ❌ | n/a | PR 46 (cb4317b). Docs only. |

### 1c. Requested, not finished
| Feature | Requested | Built | Merged to main | Deployed | Verified live | Notes |
|---|---|---|---|---|---|---|
| Live deploy of main to usamif.com [W] | ✅ | ✅ | ✅ | ❌ | ❌ | O19-L01. Sheets DEPLOY_NOW-fdf10ed-1..5. Waits for the owner. |
| Admin smoke and screenshot tests (TST-08, TST-09) [W] | ✅ | ✅ | ❌ | ❌ | ❌ | Branch origin/landing/tst08-09-smoke-screens, last commit 746cb6e (2026-12-04 16:14). Per chat-3 this is PR 90 (tests and CI only), open and parked until landing is live. I cannot read GitHub, so the PR state is chat-3's word. |
| Leads assignment (assignee column) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS row 18, queued. Migration must be 0010 (0008 and 0009 are taken). |
| Outbox retry action, policy text editing, privacy write actions [W] | ✅ | ❌ | ❌ | ❌ | ❌ | "Read part" only is built (PRS rows 21, 22, 23). |
| Landing CMS, feature registry, product registry (ADM-15, 16, 29) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS row 29, queued. Needs a migration (0010 or later). |
| MFA key rotation tool [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Queued after the reset tool (PR 47). |
| vitest 2 to 5, vinext beta.5 to 1.4 (SEC-02) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS row 3, queued. Runtime note must go to DEPLOY_BATCH first. |
| Retire the shared admin token (SEC-06 second half) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Identity-header half is merged (PR 38). Token retirement waits for an owner cutover date. |
| CSP enforce (CSP_MODE=enforce) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | Code merged in PR 43 (report-only). Enforce is the optional sheet part 4, not run. |
| Follow-up lows from reviews (PRS rows 70, 72 to 90, plus PR 32, 34, 35, 37 lows, "later" notes in rows 24 and 26, and OSS notes rows 68 and 69) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Queued, none blocks a deploy. |
| Owner-blocked rows (see REMAINING.md section 6) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Waitlist form placement, colour set, social URLs, true numbers, Docs, PWA, prices, AI label wording, product facts, email alerts, analytics, SSO, branch protection, off-server backups, staging, counsel sign-off. |
| Rejected on landing (not a gap) | ✅ | n/a | n/a | n/a | n/a | Custom roles builder, finance console, payments, plugin registry, forecasts, 3D agent view, model layer, Lottie set of 5 and others: rejected in the matrix with a reason. |

## 2. Branches
Command: `git branch -r --no-merged origin/main` (after `git fetch --all --prune` by chat-3). 5 landing branches are not merged into origin/main. The closeout branches (`origin/closeout/2026-12-05`, pass 1 docs, sha 34ff34a, merged by chat-3 as bf1eeef; and the pass 2 branch) also show until deleted. Pass 2 re-ran the command and all 5 last-commit shas below match.
| Branch | Last commit (sha, date, subject) | State |
|---|---|---|
| origin/landing/chore-ci | ee41d7f, 2026-11-27 01:26, chore(ci): add CI workflow (lint, types, tests, build, secret + dependency scan, axe) | Superseded by PR 3 (merged 48da2b6). PR 1 closed. |
| origin/landing/docs-env-names | 4bef17f, 2026-11-27 02:12, docs: env names round 2 (USAM_BASE, runbook token via dev.vars, rate limits PR #7 refs) | Superseded by PR 9 (merged 26ed0cb). PR 6 closed. |
| origin/landing/feat-lead-notify | a371370, 2026-11-27 02:18, feat(notify): webhook lead/privacy notification with id, type and note only (OD-05 A) | Superseded by PR 10 (merged 315c70f). PR 8 closed. |
| origin/landing/feat-rate-limits | 4097616, 2026-11-27 01:56, fix(rate-limit): trusted IP order, fail open with no IP, admin counts failures only without IP, evict oldest at cap | Superseded by PR 7 (merged 93daedb). PR 4 closed. |
| origin/landing/tst08-09-smoke-screens | 746cb6e, 2026-12-04 16:14, Reviewer findings: each smoke route proves the page script runs ...; screenshots kept 7 days | Unfinished for landing purposes: complete and reviewed, but not merged. chat-3 says PR 90 is open and parked until landing is live. Not a duplicate. |

## 3. Counts
Section 1 has 45 grouped rows (11 in 1a, 22 in 1b, 12 in 1c). They group features; they are not the 138 matrix rows.
- ✅ deployed and verified: 0. The live sha is unconfirmed and no owner check is on record in this brief.
- ❓ (1a): 11 rows. Merged, inside f41e530, deploy and live check unconfirmed.
- ❌ (1b): 22 rows. Merged, not deployed.
- ❌ (1c): 11 rows not built, not merged, not deployed or waiting on the owner; 1 row (rejected on landing) is not a gap.
- Unmerged remote branches: 5 (4 superseded, 1 parked).

## Pass 2 (2026-12-05): 45 rows checked, 9 fixed
Checked: 45 CHECKLIST rows, 5 branches, 46 REMAINING items, 90 PRS rows, 3 sheet parts (1, 2, 3). No mark was changed from ✅ to anything else, because no row had a ✅ for Deployed or Verified live.
Checks that passed: all 44 sha in 1a exist and are ancestors of f41e530 and of origin/main (`git rev-list --no-walk --count <shas> ^f41e530` = 0, `^origin/main` = 0); all 46 sha in 1b exist, are on origin/main, and each appears in `git log f41e530..origin/main` (157 commits, 60 merge commits); the 5 unmerged branches and their last commits match; PR 28 in live, PR 44 not in live.
Base note: the local clone has no `bf1eeef` (chat-3 says it is the docs-only closeout merge). origin/main here is still fdf10ed, so this branch was cut from origin/closeout/2026-12-05 (34ff34a, pass 1), which is fdf10ed plus the docs.
Fixes:
1. CHECKLIST "Live to main": "46 merges" now says 46 PR merges (60 merge commits).
2. CHECKLIST Branches intro: closeout branches also show in the no-merged list; pass 2 re-ran it.
3. CHECKLIST row "Follow-up lows": now names PRS rows 70, 72 to 90 and the "later" notes (rows 72 to 79 were missing).
4. REMAINING R20: same rows added.
5. REMAINING: new R46 for PRS rows 68 and 69 (OSS notes); counts now 46 items, 11 not built.
6. REMAINING R5: resolved against 915232b (node -v and wrangler@4.92.0 STOP in part 1; GET / 200 and bad waitlist 422 in part 3).
7. VERIFY_COMMANDS part 3: the 422 command now uses the sheet body `{"kind":"waitlist"}` (it used `{}`).
8. VERIFY_COMMANDS part 1: branch list allows closeout branches; main sha note for bf1eeef.
9. VERIFY_COMMANDS part 5: "smoke test (PASS 250)" changed to "(PASS)", as in the sheet; known-sheet-notes line updated to 915232b.
Spot-checked VERIFY_COMMANDS against the sheets: backup lines (part 1 step 3), duplicate check "duplicate groups: 0" (part 2 step 7b), undo (part 3), `/admin/setup` and `/api/v1/admin/consent` (part 3), canonical /about (part 5): all match. Not run: any test, any server command, any curl; `/api/v1/status` and `/contact` are not in the sheet (routes exist in the repo).
Not checked: the live sha (no server read), PR 90 state (GitHub not readable), bf1eeef (not fetched).
