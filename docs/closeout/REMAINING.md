# Landing (usamif.com) remaining work, 2026-12-05

> Status 2026-12-15: this list is from 2026-12-05. The current state of every row (done, in progress, blocked) is in `PROGRESS.md` at the repo root. Rows R4, R7 to R12, R13a, R13b, R19 and R21 are done there.


Main: 97fb9a2 (fdf10ed + docs/closeout). Live: 97fb9a2982f71cc76c733109f46dd87a16cb5ee6, confirmed on the server 2026-12-05 (before: f41e530). Nothing here is built by this closeout.
Sources: .usam-ops/plan/PRS.md, DEPLOY_BATCH.md, outputs/landing/ matrix files, DEPLOY_AUDIT_2026-12-04.md, OWNER_DECISIONS.md, chat-3 facts of 2026-12-05.
Size: S under 1 hour, M a few hours, L a day or more.

## 1. Not deployed, or owner checks
Deploy done 2026-12-05 (live 97fb9a2); the old items R1, R2, R5, R6 are removed. Only checks and the optional step are left.

| Item | Kind | Priority | Size | What it needs |
|---|---|---|---|---|
| R3 Owner browser checks after deploy: DEPLOY_NOW-fdf10ed-3.md step 9 (admin tabs, Super Admin sign-in with MFA) and DEPLOY_NOW-fdf10ed-5.md (25 canonicals) | owner check | P2 | M | Rows stay ❓ in CHECKLIST.md until done. Do not run invites, disable, role change, export or publish on real accounts. |
| R4 Optional CSP enforce (CSP_MODE=enforce, sheet part 4) | not deployed | P3 | S | Run only after R3 passes and the console shows no "Refused to" lines. |

## 2. Not merged
| Item | Kind | Priority | Size | What it needs |
|---|---|---|---|---|
| R7 origin/landing/tst08-09-smoke-screens (746cb6e, 2026-12-04): smoke and screenshot tests, CI only | not merged | P3 | S | chat-3: PR 90 is open and parked. Landing is live now, so it can be merged later (R3 first is wise). |
| R8 origin/landing/chore-ci (ee41d7f) | not merged | P3 | S | Superseded by PR 3. Keep; delete only if the owner agrees. |
| R9 origin/landing/docs-env-names (4bef17f) | not merged | P3 | S | Superseded by PR 9. Keep. |
| R10 origin/landing/feat-lead-notify (a371370) | not merged | P3 | S | Superseded by PR 10. Keep. |
| R11 origin/landing/feat-rate-limits (4097616) | not merged | P3 | S | Superseded by PR 7. Keep. |

## 3. Not built
| Item | Kind | Priority | Size | What it needs |
|---|---|---|---|---|
| R12 Leads assignment (assignee column) | not built | P2 | M | Migration number 0010, not 0008 (taken). PRS row 18. |
| R13 Privacy and consent write actions; outbox retry; policy text editing | not built | P2 | M | PRS rows 21 to 23: only the read part exists. |
| R14 Landing CMS, feature registry, product registry (ADM-15, 16, 29) | not built | P2 | L | Data and API first, then screen. New migration after 0009. |
| R15 MFA key rotation tool | not built | P2 | M | The reset tool (PR 47) is merged; rotation is queued. |
| R16 Second approver for sensitive actions | not built | P3 | M | Only when staff count passes 3 (ADM-13). |
| R17 vitest 2 to 5 and vinext beta.5 to 1.4 (SEC-02) | not built | P2 | M | Dev tooling. A runtime note goes to DEPLOY_BATCH first; no runtime bump without telling the owner. |
| R18 Retire the shared admin token (SEC-06) | not built | P2 | S | Owner gives a cutover date. |
| R19 Goal hand-off: level and hours fields | not built | P3 | S | Default taken: not sent. Owner may change. |
| R20 Review follow-up lows, PRS rows 70, 72 to 90 (rows 72 to 79 added in pass 2), the "later" notes in rows 24 and 26 (parallel guard test, ping timeout) and the PR 32, 34, 35, 37 lists (nav, perf, state art, og:url on info pages, Explore search, waitlist non-ASCII email, product-card staleness, idempotency, admin acceptance) | not built | P3 | L | The og:url bug (row 84, medium) is the first to take. Mobile Lighthouse 0.63 vs 0.85 budget (row 82). |
| R46 OSS research note per new dependency, and tracking of previous audit rows (PRS rows 68, 69; added in pass 2) | not built | P3 | S | Written with each PR that adds a dependency; no standalone work. |
| R21 Stale PRS rows (19, 25, 27, 28, 38, 40, 41, 42, 60, L-A2b, LND-UI-01b still say queued but are merged) and stale DEPLOY_BATCH lines 7, 9, 86 | not built | P3 | S | Record fix only, no code. |

## 4. Blocked
| Item | Kind | Priority | Size | What it needs |
|---|---|---|---|---|
| R22 Runtime advisories (wrangler, miniflare, undici, ws, sharp) | blocked | P2 | L | Test on an x86_64 copy of live state first (O19-L02). Default taken: stay pinned. |
| R23 Branch protection on main | blocked | P2 | S | Owner GitHub permission. |
| R24 Backups, three-way compare, staging, load test, monitoring, error tracking | blocked | P2 | L | Server access and a staging host; owner hosts and channels. |
| R25 Off-server audit and backup copy | blocked | P3 | M | Owner spend (OD-31). |
| R26 Legal policies published after counsel; private remotes; old Hub removal | blocked | P2 | M | Counsel sign-off, repo ownership, delete approval. |
| R27 Central admin shell, USAM ID SSO, Keycloak | blocked | P3 | L | Hostname and Cognito vs Keycloak decision. |
| R28 Email channel for lead alerts, analytics script, free-plans register | blocked | P3 | M | Paid provider, consent decision. |
| R29 Admin AI assistant and model spend | blocked | P3 | L | Model API and cost. |
| R30 Live featured items from product APIs (NF-06) | blocked | P3 | M | Product APIs must exist. |
| R31 Wallet, points, central packages (O19-L19) | blocked | P3 | L | The api project defines it. |
| R32 Home sections, PWA, Docs portal, sponsors, AGPL tools, 3D, video, design refs | blocked | P3 | L | Wording, install list, Docs route, billing, licence duties. |
| R33 Admin acceptance source list S-01..S-14 | blocked | P3 | S | Not in the repo; rename ids only if the owner supplies it. |

## 5. Owner decision
| Item | Kind | Priority | Size | What it needs |
|---|---|---|---|---|
| R34 Real account and pricing facts per product | owner decision | P1 | S | Cards now say "check inside the product" with no prices (PR 85). Owner gives facts per product. |
| R35 AI label wording | owner decision | P1 | S | The AI rules doc (PR 87) is merged; the label is not on the site. |
| R36 Waitlist form placement and retention period | owner decision | P2 | S | The API exists (PR 84); no page shows the form. Retention before placement. |
| R37 Brand colour set (live colours kept by default) | owner decision | P2 | S | Matrix part 1 conflict note; LM-SHR-01. |
| R38 Footer social links and Docs | owner decision | P3 | S | OD-41: URLs. |
| R39 True numbers for claims (LM-FE-12) | owner decision | P2 | S | One source per number. |
| R40 Prices on Pricing page; /pricing path and package ids | owner decision | P2 | S | OD-25e; default is no prices. |
| R41 Copy email to enquiry sender, mail provider | owner decision | P3 | S | LM-ADM-19. |
| R42 Navigation audit section 3b choices | owner decision | P3 | S | Defaults taken, not built. |
| R43 More admin roles (Moderator, Analyst) and who are the first staff | owner decision | P3 | S | OD-24c, Q18. |
| R44 Ask USAM as Daleel and provider | owner decision | P3 | S | Default: rule-based guide labelled "guide, not AI". |
| R45 Canonical product domains | owner decision | P3 | S | LM-SHR-08. |

## Frozen work in flight (owner freeze)
Read from GitHub (read-only): 0 open pull requests. Unmerged remote branches: 4. PR 90 (smoke and screenshot tests, R7) is now merged, so R7 above is done.
- origin/landing/chore-ci (ee41d7f): superseded, content is in main (PR 3). Keep, do not merge. Nothing left.
- origin/landing/docs-env-names (4bef17f): superseded, content is in main (PR 9). Keep, do not merge. Nothing left.
- origin/landing/feat-lead-notify (a371370): superseded, content is in main (PR 10). Keep, do not merge. Nothing left.
- origin/landing/feat-rate-limits (4097616): superseded, content is in main (PR 7). Keep, do not merge. Nothing left.
- No other branch holds unmerged work. Open items are the not-built rows R12 to R21 above.

## 6. Counts
- 42 items (R1, R2, R5, R6 removed): 2 deploy-side (R3 owner checks, R4 CSP enforce), 5 not merged (1 parked PR 90 branch, 4 superseded), 11 not built, 12 blocked, 12 owner decisions.
- Unmerged remote branches: 5.
- P1 items: R34, R35.
