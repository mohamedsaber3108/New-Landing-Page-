# Technical Report: USAM Master Site (Landing)

## Executive Summary

The USAM Master Site is the front door of the USAM group. It is a bilingual (English and Arabic, with right-to-left layout) website that explains the group's four products (Education, Career, Freelancing, Kids), guides each visitor to the right one, and captures leads. Behind a private sign-in it also holds a staff admin console for handling those leads, privacy requests, consent records, legal policies, notifications, staff accounts and an audit trail.

The site is in production. The current main version has been deployed and checked live: the home page answers, and the lead form rejects bad input as designed.

What was built, counted from the repository:

- 89 merged pull requests and 344 commits.
- 36 HTTP route files exposing 43 handlers (public and admin API).
- 9 admin console sections, 3 staff roles, 12 database tables, 10 database migrations.
- 92 unit test files holding 771 tests, plus 20 end-to-end test files holding 85 browser tests.
- About 36,600 lines of hand-written application, test and tooling code.

Payments are not part of this site. Product accounts, plans and payments live on the product platforms, and the site only routes people there. Several admin write actions and owner decisions are still open (see Roadmap).

## Product Overview

**Problem.** A group with four different learning, career and work products needs one trustworthy entry point. Visitors do not know which product fits them. The group also needs to collect enquiries and consent properly, and to keep legal pages in one place.

**Solution.** One public site that:

- explains the group and each product in English and Arabic;
- offers a guided "which product is for me" helper and a site search ("Explore");
- takes enquiries, partnership and waitlist sign-ups, and privacy requests;
- hosts the legal centre (privacy, terms, cookies, refunds, payments, AI use, privacy requests);
- gives staff a secure console to work the incoming data.

**Target users.**

- Learners, job seekers, freelancers and parents choosing a product.
- Businesses and government bodies looking for partnership.
- USAM staff who handle leads and compliance.

**Main journeys.**

1. A visitor lands on the home page, picks a language, reads about the products, and follows a card to the product's own site.
2. A visitor asks the guide a question and is pointed to the best product. Only the resolved product choice is stored, never the raw message.
3. A visitor sends an enquiry. It is validated, stored, and a staff notification is queued.
4. A visitor files a privacy request or changes cookie consent. Both are recorded.
5. A staff member signs in with a password and a second factor, reviews leads, changes their status, and exports them.
6. A super admin invites staff, changes roles, and publishes policy versions. Every sensitive action is written to a tamper-evident audit log.

## Feature Catalog

### Public site

| Feature | What it does | Value |
|---|---|---|
| Bilingual pages (English, Arabic) | Server-rendered language and direction, a copy file per language, a parity test that fails when a string is missing in one language | Arabic is a first-class language, not a translation add-on |
| Home page with intro | A short animated intro, product cards, package cards without invented prices | Clear first impression with honest content |
| Product destination cards | One card per product with its task, link and a note to "check inside the product" where facts are not confirmed | No unverified claims about accounts or prices |
| Mega-menu and footer columns | Grouped navigation, keyboard and screen-reader support | Easy to find things |
| Explore search | Searches the site with English and Arabic synonyms and says honestly when nothing matches | Visitors are not misled |
| Guide ("Ask USAM") | Rule-based routing to a product, labelled as a guide and not as AI | Honest labelling, no automated decisions |
| Contact and enquiry forms | General, product help, partnership, government, enterprise forms with typed categories and field-level errors | Structured leads |
| Waitlist | API for waitlist sign-ups with one entry per email and product (built; no page shows the form yet) | Ready for a product that is not open |
| Legal centre | Seven policy types (privacy, terms, cookies, refunds, payments, AI use, privacy requests), each in both languages with section anchors | Compliance in one place |
| Cookie consent | Consent events recorded per purpose from a documented purpose list, with a test that the document matches the code | Provable consent |
| Privacy request form | Visitors can file a request about their data | Meets data-rights expectations |
| Status help | Plain explanation of the site status | Fewer support questions |
| Motion and backgrounds | Shared motion tokens, scroll reveal, card glow, state art for success and empty results, with reduced-motion support | Polished, accessible feel |
| Print styles, sitemap, robots, canonical links | One canonical link per page and a sitemap | Search visibility |
| Brand | Official logo component with fixed size | Consistent identity |

### Public API (v1)

Consent, content pages, FAQs, feedback, guide routing, leads, legal documents, legal requirements, privacy requests, products, search and status. Responses use one standard envelope, and public writes are rate limited and idempotent (a repeated submission does not create a duplicate).

### Admin console (staff only)

| Section | What it does | Value |
|---|---|---|
| Overview | Role-aware home with counts | Quick status |
| Leads | List, filter, change status, CSV export with a fresh second-factor check, hourly export limit, and spreadsheet-formula guard | Works the pipeline safely |
| Privacy requests | Read view of requests | Compliance tracking |
| Consent | Read view of consent records | Proof of consent |
| Notifications (outbox) | Shows queued lead notifications and processes them | Staff are alerted to new leads |
| Policies | Read, version history, preview, publish (publisher is the signed-in person) | Controlled legal changes |
| System health | Service and data checks | Early warning |
| Staff | List, disable and restore, role change, invite by one-time link, re-issue link | Access control without shared passwords |
| Audit | Viewer for the audit trail | Accountability |

Also in the console: a reason and preview step before sensitive actions, a command palette, a first-use tour, a shared set of states (loading, empty, error), toasts, a dark mode and an environment bar.

### Staff security features

Three roles (super admin, admin, lead inbox agent) with named permissions; password sign-in with lockout; time-based second factor with backup codes; step-up re-check for sensitive actions; session expiry with a warning; one-time invite links; a command-line tool to reset a staff member's second factor.

## Development Journey

The work followed five phases.

- **Foundation.** The site shell, the bilingual copy system, the legal centre, navigation, search and the first lead form. A first continuous-integration pipeline and the first end-to-end tests.
- **Core Product.** Product cards, package cards, the guide, consent and privacy requests, the lead notification queue, language and direction on the server, and the Back-button fix.
- **Expansion.** The admin console: staff accounts, roles, second factor, audit log with a hash chain, then tabs for leads, privacy, consent, notifications, policies, health and staff, CSV export, invites.
- **Hardening.** Security headers, a content security policy with per-response nonces, rate limits, an identity-header fix, a build check that blocks development shortcuts, accessibility and performance checks in CI, a runtime pin after a production incident, and acceptance tests for admin scenarios.
- **Production.** A full deploy with a state backup, database migrations, a stress smoke test of the real runtime, public checks, and a closeout checklist that marks each feature as built, merged, deployed and verified.

## Enhancements & Changes

**UX.** Home intro, scroll reveal, card glow, blurred header, section backgrounds, state art, product destination cards, honest "no match" search, a status help panel, and consistent admin states, toasts and dialogs.

**Performance.** A layout-shift budget enforced in end-to-end tests, a mobile and desktop Lighthouse run in CI, pages that allow the browser back-forward cache, and a no-JavaScript render check.

**Security.** Security headers; a content security policy (report-only by default, with an enforce switch built); rate limits on admin and public writes; second factor for admin roles; lockout; hashed audit chain; reason capture before sensitive actions; log redaction tests; a build scan that fails if test shortcuts ship.

**Data.** Ten migrations. The latest adds invite storage and a unique waitlist entry per email and product (with a documented down script). A duplicate check runs before the unique index is applied.

**Integrations.** A lead-notification webhook that sends only an id and a type, never personal data. Product hand-off links that carry the language.

**Operations.** A deployment rule set: pre-check, full state backup, version check, smoke test, undo steps. A closeout checklist and a verification command list.

## Architecture

The site is one full-stack application. Pages are rendered on the server, a small request layer sets caching, language and security headers, and route handlers expose the API. Data lives in a SQL database accessed through a typed query layer. A separate queue table drives notifications.

```mermaid
flowchart LR
  V[Visitor browser] --> RP[Reverse proxy, TLS]
  S[Staff browser] --> RP
  RP --> APP[Web application runtime]
  APP --> PX[Request layer: headers, language, CSP nonce]
  PX --> PG[Server-rendered pages]
  PX --> API[API route handlers]
  API --> RL[Rate limit and idempotency]
  API --> AU[Staff auth, roles, MFA]
  API --> DB[(SQL database)]
  AU --> AL[Audit log, hash chain]
  AL --> DB
  API --> OB[Outbox queue]
  OB --> DB
  OB -->|id and type only| WH[Notification webhook]
  APP --> PRODS[Links to the four product sites]
```

The application code is organised in clear folders: pages and API (`app`), screens (`components`, 21 admin components and 61 shared interface primitives), business logic (`lib`, 54 files), data definitions (`db`, `drizzle`), and tooling (`scripts`, 24 files).

## Technology Stack

| Technology | Why it fits |
|---|---|
| React 19 and Next-style app router (via the vinext framework layer) | Server rendering for speed and search, one codebase for pages and API |
| TypeScript | Catches mistakes before release; types shared between screens and API |
| Tailwind CSS and a shared interface kit | Consistent design, fast styling, right-to-left support |
| Drizzle ORM with SQLite-compatible SQL | Typed queries, simple migrations, no separate database server to run |
| Cloudflare-compatible runtime (wrangler, workerd) run locally on the server | Same runtime used in tests and production; small footprint |
| Zod | Input validation at every public boundary |
| Vitest | Fast unit tests with a fake database |
| Playwright and axe | Real-browser workflow and accessibility tests |
| Lighthouse | Performance measurement |
| GitHub Actions | Automated checks on every change |
| Gitleaks and npm audit | Secret and dependency scanning |

## Infrastructure & Deployment

- **Hosting model.** A single Linux virtual machine at a major cloud provider. A reverse proxy ends TLS and forwards to the application. The application runs as a system service managed by systemd and restarts on failure.
- **Containers.** Not used. The application runs directly under the service manager. This is simple for one site but is a documented limit (see Risks).
- **Data location.** The SQL database is stored as local state on the same machine.
- **CI/CD.** Six automated jobs on every pull request and on main: install, lint, type check, unit tests and build with the no-shortcuts check; secret scan (blocking); dependency scan for high-severity issues (blocking); end-to-end tests against a freshly migrated database (blocking); accessibility scan (report-only); Lighthouse (report-only). Deployment is a manual, scripted step run by the owner, not automatic.
- **Environments.** Local development, CI (random per-run secrets, never committed), and production. A separate staging host does not exist yet.
- **Backups and rollback.** Before each deploy the whole local state folder is copied and compared byte for byte. Rollback is: stop, restore that folder, return to the previous version, rebuild, start. This rule was written after a runtime upgrade once broke local data, and the runtime is now pinned to a tested version.
- **Monitoring.** A smoke test hits key pages 250 times against the real runtime after each deploy, and an audit-chain verify tool checks log integrity. Full external monitoring and error tracking are not in place yet (see Roadmap).

## Data Model Overview

Twelve tables:

| Group | Tables | Role |
|---|---|---|
| Leads | enquiries, guide signals | Enquiries and waitlist rows (one per email and product for waitlist); anonymous product-intent signals |
| Reliability | idempotency keys, outbox events | Safe retries; queued notifications |
| Privacy | consent events, privacy requests, policy publications | Consent proof, data-rights requests, published policy versions |
| Staff | staff users, backup codes, invites, sessions | Accounts, second factor, one-time invites, sign-in sessions |
| Accountability | admin audit | Append-only log where each row is chained to the one before it |

Relationships are simple: staff users own sessions, backup codes and invites; audit rows reference the acting staff member; enquiries link to a product and a kind. Accounts, plans and payments of the products are deliberately not modelled here.

## Integrations & Third-party Services

- Four product sites, reached by links that carry the visitor's language.
- A lead notification webhook (optional, sends only an id and a type).
- Fonts are served by the site itself (no third-party font host), and the content security policy allows only same-origin loading.
- GitHub for source control and CI, with a secret scanner action.
- Not integrated: email provider, analytics script, payment provider, AI model. They are not part of the live site.

## Security & Data Protection

- **Authentication.** Staff sign in with a passphrase and a time-based second factor. Admin and super admin roles require it. Lockout slows guessing.
- **Roles.** Super admin, admin and lead inbox agent, each with named permissions checked on every route. Test matrices cover the role-by-route combinations.
- **Sensitive actions.** Need a fresh second-factor check and a written reason. CSV export is rate limited and guarded against spreadsheet formula injection.
- **Audit.** Every sensitive action is logged in a hash-chained table, and a tool verifies the chain.
- **Data handling.** Guide messages are never stored. The webhook carries no personal data. Logs are redacted (tested). Public policy output is redacted (tested).
- **Browser protection.** Security headers, per-response script nonces, framing denied, staff pages never cached or indexed.
- **Secrets.** Kept in server environment only, never in the repository. A blocking secret scan and a build check enforce this.
- **Dependencies.** A blocking audit for high-severity production issues. Some advisories on the local runtime tooling remain open on purpose (see Risks).
- **Not yet done.** Content policy enforce mode is built but not switched on. Branch protection and an off-server audit copy are open.

## Performance & Scalability

- Pages are server-rendered and use caching rules that allow the browser back-forward cache while stopping shared caches from mixing languages.
- A layout-shift budget is a blocking test; Lighthouse is measured on mobile and desktop in CI.
- A known gap: the mobile Lighthouse score is below the target budget and is on the Roadmap.
- Scalability is bounded by the single-machine, local-database design. It fits a marketing and lead site with modest write volume. Growth beyond one machine needs a managed database and a staging host.

## Quality & Engineering Practices

- **Tests.** 92 unit test files with 771 tests, and 20 end-to-end files with 85 browser tests (workflows, accessibility, Arabic, security headers, navigation, no-JavaScript render, performance budget, screenshots).
- **Automated checks.** Lint, type check, build, no-shortcuts scan, secret scan, dependency scan, accessibility and Lighthouse on every change.
- **Review gate.** No change reaches main without green CI and a reviewer's approval. Anything touching users, admin, money or data also goes to three independent judges (security, engineering, product) before it is merged. Heads of reviewed changes are frozen while judges read them.
- **Process.** Small pull requests, a template, deployment sheets with undo steps, and a closeout checklist that separates built, merged, deployed and verified.

## Scale of the Work

| Measure | Count |
|---|---|
| Merged pull requests | 89 |
| Commits | 344 |
| Tracked files | 453 |
| Hand-written code lines (excluding vendored files and generic interface primitives) | about 36,600 |
| Route files / handlers | 36 / 43 |
| Admin sections | 9 |
| Admin components | 21 |
| Database tables / migrations | 12 / 10 |
| Unit test files / tests | 92 / 771 |
| End-to-end files / tests | 20 / 85 |
| Documentation files | 26 |

This is a substantial build for a single site. It is not only pages: it carries a full staff identity system with second factor, a tamper-evident audit trail, consent and privacy handling, bilingual content with parity tests, and a deployment process shaped by a real incident. Every change passed an automated and a human gate.

## Key Facts at a Glance

| Fact | Value |
|---|---|
| Languages | 2 (English, Arabic with right-to-left) |
| Products routed to | 4 |
| Policy types | 7 |
| Staff roles | 3 |
| Admin sections | 9 |
| API route files / handlers | 36 / 43 |
| Database tables / migrations | 12 / 10 |
| Unit tests / browser tests | 771 / 85 |
| CI jobs | 6 (4 blocking; accessibility and Lighthouse report-only) |
| Merged PRs / commits | 89 / 344 |
| Payments | Not part of this site |

## Current Status

**Production.** The public site, lead capture, legal centre and admin console are deployed. The home page and lead validation are verified live. Screen-level browser checks of the admin tabs and of every page's canonical link are still pending an owner walkthrough, so those rows are deployed but not yet marked verified.

## Roadmap

Next steps, taken from the remaining-work list:

1. Owner browser checks of the admin screens and page canonicals, then switch the content security policy to enforce mode.
2. Leads assignment, privacy and consent write actions, outbox retry, and policy text editing.
3. A content management layer: landing content, a feature registry and a product registry.
4. A key-rotation tool for the staff second factor, and retirement of the shared admin token.
5. Development tooling upgrades (test runner and framework layer) with a runtime note first.
6. Follow-up fixes from reviews, starting with the page address tag on info pages, and bringing mobile performance to budget.
7. Operations: branch protection, backups with a three-way compare, a staging host, load test, monitoring and error tracking, an off-server copy of audit and backups.
8. Owner decisions that unlock features: real account and pricing facts per product, AI label wording, waitlist form placement and retention, brand colour set, social links, verified claims, email alerts, analytics, central sign-in, and legal sign-off before publishing final policies.

## Technical Risks & Debt

- **Single machine, local database.** One failure domain. Backups are copied by hand before a deploy. A managed database and an off-server copy are open items.
- **No staging host and no load test.** Changes are verified in CI and then live.
- **Runtime pinned.** A newer runtime once broke local data and crashed. The pin is safe but leaves known advisories in runtime tooling. An upgrade needs a test on a copy of live state on matching hardware.
- **Manual deploys.** Careful and documented, but dependent on one person following steps.
- **Open review follow-ups.** A list of low and medium items, including an incorrect page address tag on info pages and mobile Lighthouse under budget.
- **Branch protection not enabled.** The review gate is a team rule, not yet enforced by the platform.
- **Features built but off or not shown.** Content policy enforce mode, the waitlist form page, and admin write actions listed in the Roadmap.
- **Several data claims on product cards are deliberately empty** until the owner supplies facts.
