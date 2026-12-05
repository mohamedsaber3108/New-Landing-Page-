# Landing (usamif.com) closeout checklist, 2026-12-05

| Item | Value | Evidence |
|---|---|---|
| Live sha | 97fb9a2982f71cc76c733109f46dd87a16cb5ee6 ✅ | Owner server output 2026-12-05: fast-forward to 97fb9a2 (= fdf10ed + docs/closeout only), service active, HEAD 97fb9a2. Before: f41e530 (server `git rev-parse HEAD`). |
| Runtime | node v22.23.3, wrangler 4.92.0, miniflare 4.20260515.0, workerd 1.20260515.1 | Owner server output. No package changes. Exactly 6 drizzle files changed. |
| State backup | /home/ubuntu/usam-state-backup-fdf10ed | Taken before the migrations; `diff -rq` found no difference. |
| Build | `npm ci` and build passed | "check-no-dev-shortcuts: 210 files clean". |
| Migrations | 0009 duplicate check: 0 groups. 0008 applied 3/3, 0009 applied 1/1 | Table list after shows enquiries_waitlist_email_product_uq and staff_invites. |
| Service | active; smoke-workerd PASS (250 requests, 50 rounds) | Journal has no real errors (only build file names). audit-verify: OK, 2 rows, chain intact. |
| Public checks | / 200; bad waitlist POST to /api/v1/leads 422; /admin/setup 200; /api/v1/admin/consent 401; /api/v1/admin/staff 401 | chat-3, 2026-12-05. |
| origin/main | 97fb9a2982f71cc76c733109f46dd87a16cb5ee6 (PR 92 merge) | Worktree HEAD at closeout/2026-12-05-live. |
| Date | 2026-12-05 | |

Marks: ✅ proven, ❌ no, ❓ unclear (reason given).
Deployed rule: ✅ when the merge is an ancestor of 97fb9a2 and 97fb9a2 is confirmed live (it is, see above).
Verified live rule: ✅ only where a check above proves it: health and smoke, migrations 0008 and 0009, the waitlist 422, the admin auth gates (consent, staff), admin setup, the audit chain. Every other row stays ❓ until the owner's browser checks (DEPLOY_NOW-fdf10ed-3.md step 9; see REMAINING.md).
[W] = requested since 2026-11-27 (orders 016 to 019 and the closeout-era rows).
Counts at the end of this file. Matrix files in outputs/landing/ are stale in places; this file follows `git log` and PRS.md.

## 1. Features

### 1a. Merged, ancestors of f41e530 (live before; now inside 97fb9a2)
| Feature | Requested | Built | Merged to main | Deployed | Verified live | Notes |
|---|---|---|---|---|---|---|
| Early site: legal centre, mega-menu, Explore search, SEO sitemap, official address and email, print styles, no public draft labels | ✅ | ✅ | ✅ | ✅ | ❓ | Commits a4d2220, 3ef3d2e, 27009f0, 9346c97, f4dc096. Home 200 only. |
| CI, lint and types, e2e suite, admin auth tests, log redaction tests [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 3 (48da2b6), 5 (7fe6433), 12 (f601247), 13 (3ecc5a6), 16 (bb73290), 18 (0b01144). CI/test only. |
| Dependency security: next, react 19.2.9, wrangler [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 2 (6dae986), 17 (8e16c7f), 19 (c8fafad). Runtime pinned (PR 31). Advisories on wrangler/miniflare stay open (owner decision). |
| Rate limits on admin and public POST, env names doc [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 7 (93daedb), 9 (26ed0cb). nginx X-Real-IP done 2026-11-30. |
| Lead notification webhook (id and type only) [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 10 (315c70f). USAM_LEAD_NOTIFY_* on the server not checked. |
| Page language and direction on the server, copy split, browser Back fix [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 11 (a66a32b), 14 (8dac3e7), 24 (6b870b6). |
| Staff accounts and 3 roles, staff MFA, audit log with hash chain, admin shell [W] | ✅ | ✅ | ✅ | ✅ | ✅ | PR 15 (2539b33), 20 (7ed1b70), 22 (9e8499c), 23 (bb234f2). Proven: audit-verify OK (2 rows, chain intact). MFA sign-in itself is ❓ (owner browser check). |
| Footer columns, shared USAM logo, package cards (no prices), full Arabic pass, scroll reveal [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 21 (e74221f), 25 (c961f64), 26 (352535d), 27 (27c2d6a), 28 (3d03cf1), 29 (6eafc2b). |
| Admin Overview, Leads list and status change, Audit viewer [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 32 (1fe99f6), 33 (d96cd43), 34 (454c1ab), 35 (6adf5d2). |
| Arabic fonts, security headers, identity-header fix, no dev shortcuts in build, PR template, status help, consent purposes doc, CSP with nonces (report-only) [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 36 to 43. Build check "210 files clean" covers no-dev-shortcuts only. CSP_MODE stays unset. |
| 5-second home intro [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 30 (f41e530). |

### 1b. Merged after f41e530 (PR 44 to 89): now deployed in 97fb9a2
| Feature | Requested | Built | Merged to main | Deployed | Verified live | Notes |
|---|---|---|---|---|---|---|
| Admin Privacy requests and Consent tabs (read) [W] | ✅ | ✅ | ✅ | ✅ | ✅ | PR 44 (d553dc9), 45 (f35e91f). Proven: /api/v1/admin/consent gives 401 (gate only). Tab screens ❓. Write actions not built. |
| MFA reset tool on the server [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 47 (106cdd3). Tool present, NOT run. Key rotation not built. |
| Goal hand-off links to products (from=usam, lang) [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 48 (7bc5b3f). |
| Notifications (outbox) tab and non-https webhook note [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 49 (43dbce1), 50 (c31b1f4). Retry not built. |
| Policies tab: read, history, preview, publish, publisher = signed-in actor [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 51 (f414cff), 53 (51b18cc), 63 (05af475), 65 (89733dd). |
| System health tab and API [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 52 (bada221), 54 (355ec88). Smoke PASS covers the service, not this tab. |
| Staff management: list, disable/restore, role change, invite by one-time link, new link [W] | ✅ | ✅ | ✅ | ✅ | ✅ | PR 55 (322e388), 56, 57, 58 (4f28ac7, migration 0008), 59, 61. Proven: 0008 applied 3/3 (staff_invites exists), /api/v1/admin/staff 401, /admin/setup 200. Screens ❓. Do not test on real accounts. |
| Leads CSV export with step-up, 10/hour limit, formula guard [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 60 (736a7fb), 62, 64. One server only. |
| Admin states kit, menu groups, env bar, dark mode, UI parts, toast [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 66 to 69, 72, 73. |
| Reason and preview before sensitive actions; Ctrl+K palette and tour [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 70 (135695c), 71 (05e4bf0). |
| Consent purpose catalogue doc and drift test [W] | ✅ | ✅ | ✅ | ✅ | n/a | PR 74 (90fa133). Doc and test. |
| Motion tokens, 72px blurred header, card glow, section backgrounds [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 75 (920f0a3), 76 (9f6fea2). Visible: owner browser check. |
| Accessibility pass (axe on main pages) [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 77 (d15f37c). |
| Navigation audit and keyboard / screen reader fixes [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 78 (doc), 79 (f18cfb3). |
| Performance gate in CI [W] | ✅ | ✅ | ✅ | ✅ | n/a | PR 80 (3a861c6). CI only. |
| State art (success tick, empty search) [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 81 (0c2f174). |
| Canonical per page, no-JS render check, link check [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 82 (04c2800). 25 canonicals: owner check (sheet part 5). og:url on info pages still home URL (PRS row 84). |
| Explore: EN/AR synonyms, honest no-match [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 83 (dd6599c). |
| Waitlist as a lead type (API only, no form on any page) [W] | ✅ | ✅ | ✅ | ✅ | ✅ | PR 84 (28f8d1c, migration 0009). Proven: duplicate check 0 groups, 0009 applied 1/1, enquiries_waitlist_email_product_uq exists, bad POST gives 422. |
| Product destination cards, enquiry form review note, idempotency fix [W] | ✅ | ✅ | ✅ | ✅ | ❓ | PR 85 (3ba1266), 86 (0198be0), 88 (5ca4fc8). |
| AI rules doc and admin acceptance tests (14 scenarios) [W] | ✅ | ✅ | ✅ | ✅ | n/a | PR 87 (ec9d52e), 89 (fdf10ed). No site change. |
| Docs: "f41e530 is live" note [W] | ✅ | ✅ | ✅ | ✅ | n/a | PR 46 (cb4317b). Docs only. |

### 1c. Requested, not finished or other
| Feature | Requested | Built | Merged to main | Deployed | Verified live | Notes |
|---|---|---|---|---|---|---|
| Live deploy of main to usamif.com [W] | ✅ | ✅ | ✅ | ✅ | ✅ | O19-L01. Done 2026-12-05: live 97fb9a2, smoke PASS, status active. |
| Closeout docs (PR 91, 92) | ✅ | ✅ | ✅ | ✅ | n/a | Inside 97fb9a2. |
| Admin smoke and screenshot tests (TST-08, TST-09) [W] | ✅ | ✅ | ❌ | ❌ | ❌ | origin/landing/tst08-09-smoke-screens, 746cb6e. PR 90 stays parked; landing is live now, so it can be merged later (CI/tests only). |
| Leads assignment (assignee column) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS row 18. Migration 0010 (0008 and 0009 taken). |
| Outbox retry action, policy text editing, privacy write actions [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS rows 21 to 23. |
| Landing CMS, feature registry, product registry (ADM-15, 16, 29) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS row 29. Migration 0010 or later. |
| MFA key rotation tool [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Queued. |
| vitest 2 to 5, vinext beta.5 to 1.4 (SEC-02) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | PRS row 3. Runtime note first. |
| Retire the shared admin token (SEC-06 second half) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Waits for an owner cutover date. |
| CSP enforce (CSP_MODE=enforce) [W] | ✅ | ✅ | ✅ | ❌ | ❌ | Code in PR 43 (report-only, live). Enforce is optional sheet part 4, not run. |
| Follow-up lows from reviews (PRS rows 70, 72 to 90, PR 32, 34, 35, 37 lows, rows 24 and 26 notes, OSS rows 68 and 69) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Queued. |
| Owner-blocked rows (see REMAINING.md section 5) [W] | ✅ | ❌ | ❌ | ❌ | ❌ | Waitlist form placement, colour set, social URLs, numbers, Docs, PWA, prices, AI label, product facts, email alerts, analytics, SSO, branch protection, backups, staging, counsel. |
| Rejected on landing (not a gap) | ✅ | n/a | n/a | n/a | n/a | Rejected in the matrix with a reason. |

## 2. Branches
5 landing branches are not merged into origin/main (command: `git branch -r --no-merged origin/main`). Closeout branches may also show until deleted.
| Branch | Last commit | State |
|---|---|---|
| origin/landing/chore-ci | ee41d7f | Superseded by PR 3. |
| origin/landing/docs-env-names | 4bef17f | Superseded by PR 9. |
| origin/landing/feat-lead-notify | a371370 | Superseded by PR 10. |
| origin/landing/feat-rate-limits | 4097616 | Superseded by PR 7. |
| origin/landing/tst08-09-smoke-screens | 746cb6e | PR 90, parked, can now be merged. |

## 3. Counts (updated 2026-12-05 landing live)
Section 1 has 46 grouped rows (11 in 1a, 22 in 1b, 13 in 1c; the 1c "Closeout docs" row is new).
- Deployed ✅: 11 (1a) + 22 (1b) + 2 (1c) = 35 rows.
- Deployed and Verified live ✅: 5 rows: staff/audit (1a); Consent tabs, Staff management, Waitlist (1b); Live deploy (1c).
- Deployed, verified ❓ (owner browser checks): 10 in 1a, 15 in 1b.
- Deployed, verified n/a (docs, CI): 4 in 1b, 1 in 1c.
- Not deployed: 11 rows in 1c (not built, parked, waiting on the owner, or CSP enforce not run); 1 of them is "rejected, not a gap".
- Unmerged remote branches: 5 (4 superseded, 1 parked).

## Update 2026-12-05 landing live
- Live moved from f41e530 to 97fb9a2982f71cc76c733109f46dd87a16cb5ee6 (fdf10ed + docs/closeout only). 157 code commits (PR 44 to 89) went live.
- Evidence: server HEAD 97fb9a2; npm ci and build passed (210 files clean); no package changes, 6 drizzle files; state backup /home/ubuntu/usam-state-backup-fdf10ed with no diff; duplicate check 0; 0008 3/3 and 0009 1/1; smoke-workerd PASS (250 requests); audit-verify OK (2 rows); chat-3 public checks 200 / 422 / 200 / 401 / 401.
- Every row whose merge is an ancestor of 97fb9a2 is Deployed ✅. Verified live ✅ only where listed above.
- Still ❓: the owner browser checks in DEPLOY_NOW-fdf10ed-3.md step 9 and the 25 canonicals (part 5).
- PR 90 stays parked and can be merged later. CSP enforce was not run.
- Not run by this update: tests, any server command, any GitHub read. The facts come from the owner's server output and chat-3.
