# Technical Report: USAM Master Site (Landing), Full Platform

## Executive Summary

The USAM Master Site is the front door of the USAM group. It is a bilingual (English and Arabic, with right-to-left layout) website that explains the group's four products (Education, Career, Freelancing, Kids), guides each visitor to the right one, and captures leads. Behind a private sign-in it also holds a staff admin console for handling those leads, privacy requests, consent records, legal policies, notifications, staff accounts and an audit trail.

The site is in production. The current main version has been deployed and checked live: the home page answers, and the lead form rejects bad input as designed.

What was built, counted from the repository:

- 90 merged pull requests and 346 commits on main.
- 36 HTTP route files exposing 43 handlers (public and admin API).
- 27 screens (25 public pages, the admin console and its first-time setup page), 9 admin console sections, 3 staff roles.
- 13 database tables and 10 database migrations.
- 92 unit test files (748 declared test cases) and 20 end-to-end test files (85 browser tests).

Payments are not part of this site. Product accounts, plans and payments live on the product platforms, and the site only routes people there. Several admin write actions and owner decisions are still open (see Roadmap).

## System Inventory

Counts below were taken from the code on main. "How counted" says where.

| Item | Count | How counted |
|---|---|---|
| Applications | 1 | One full-stack web application (one package manifest) |
| Page entry files | 4 | Home page, a catch-all information page, admin console, admin setup |
| Screens / pages | 27 | 25 public paths in the sitemap list, plus admin console and admin setup |
| Admin console sections | 9 | Overview, Leads, Privacy, Consent, Notifications, Policies, Health, Staff, Audit |
| API route files | 36 | Files named route in the API folder |
| API endpoints (handlers) | 43 | Exported GET and POST handlers in those files |
| API groups | 3 | Public v1 (12 route files, 13 handlers), admin v1 (22 route files, 26 handlers), two older public routes (enquiries and guide signals, 4 handlers) |
| Backend modules | 25 | Files in the API logic folder |
| Data tables | 13 | Table definitions in the schema file |
| Migrations | 10 (+1 down script) | SQL files in the migration folder |
| Integrations | 2 live-capable, 1 optional | Product hand-off links; lead-notification webhook (optional); GitHub for source and CI |
| Background jobs | 1 | Notification outbox worker, started by an admin action |
| Scheduled tasks | 0 | No cron or timer found in code. A scheduled consumer is noted in code comments as future |
| Automated CI jobs | 6 | Jobs in the workflow file |
| Unit test files | 92 | Test files in the test folder |
| Unit test cases | 748 | Declared test cases found by pattern; parameterised cases run more |
| End-to-end test files / cases | 20 / 85 | Spec files and test declarations in the e2e folder |
| Shared UI primitives | 61 | Files in the shared UI folder |
| Admin components | 21 | Files in the admin component folder (17 screens/helpers, 4 base controls) |
| Languages | 2 | English and Arabic copy files |
| Operational scripts | 24 | Files in the scripts folder |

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

**User roles.**

| Role | What they can do |
|---|---|
| Visitor (no sign-in) | Read all public pages, search, use the guide, send enquiries and waitlist entries, change cookie consent, file privacy requests |
| Lead inbox agent | Sign in, see the overview, work leads (view, change status) |
| Admin | Everything the agent can, plus privacy and consent views, notifications, health, audit view, lead export |
| Super admin | Everything above, plus staff management (invite, re-issue link, disable, restore, role change) and policy publishing |

Exact permission names are in the staff permissions module and covered by role-by-route test matrices.

## Feature Catalog

### Public site (27 screens in total, grouped by area)

| Area | Pages | What it does | Value |
|---|---|---|---|
| Home | Home | Animated intro, product cards, package cards without invented prices | Clear first impression with honest content |
| Group | About, Ecosystem, How it works, Trust, FAQ | Explains the group, the four products, how things fit, and common questions | Builds trust |
| Audiences | For individuals, For enterprises, Government, For talent, Kids, Pricing | One page per audience; pricing page states no prices until facts are confirmed. An old "for business" address redirects to enterprises | Each visitor sees what applies to them |
| Discovery | Explore, Guide | Site search with English and Arabic synonyms that says honestly when nothing matches; rule-based guide labelled "guide, not AI" | Visitors reach the right product without being misled |
| Contact | Contact | Forms for general, product help, partnership, government and enterprise enquiries, with typed categories and field-level errors | Structured leads |
| Legal centre | Legal, Privacy, Terms, Cookies, Refunds, Payments, AI use, Privacy requests | Seven policy types in both languages with section anchors; privacy request form | Compliance in one place |
| Utility | Status, Sitemap | Plain explanation of site status; human-readable site map | Fewer support questions |
| Admin | Admin console, Admin setup | Staff console (below); first-time setup of the first staff account | Controlled access |

Other public features:

| Feature | What it does | Value |
|---|---|---|
| Bilingual rendering | Server-rendered language and direction, a copy file per language, a parity test that fails when a string is missing in one language, Arabic fonts served by the site | Arabic is a first-class language |
| Product destination cards | One card per product with its task and link, and a note to "check inside the product" where facts are not confirmed | No unverified claims |
| Mega-menu and footer columns | Grouped navigation, keyboard and screen-reader support | Easy to find things |
| Waitlist | API for waitlist sign-ups with one entry per email and product (built, not yet enabled on any page) | Ready for a product that is not open |
| Cookie consent | Consent events recorded per purpose from a documented purpose list, with a test that the document matches the code | Provable consent |
| Motion and backgrounds | Shared motion tokens, scroll reveal, card glow, success and empty-state art, reduced-motion support | Polished, accessible feel |
| Search engine basics | One canonical link per page, sitemap and robots files, print styles | Search visibility |
| Brand | Official logo component with fixed sizes | Consistent identity |

### Public API (v1)

Consent, content pages, FAQs, feedback, guide routing, leads, legal documents, legal requirements, privacy requests, products, search and status (12 route files, 13 handlers), plus two older public routes for enquiries and anonymous guide signals. Responses use one standard envelope. Public writes are rate limited and idempotent (a repeated submission does not create a duplicate).

### Admin API (22 route files, 26 handlers)

| Group | Route files | Purpose |
|---|---|---|
| Authentication | 9 | Setup, login, second-factor login, logout, current user, second-factor setup, verify, step-up, backup codes |
| Leads | 2 | List and update; export |
| Privacy and consent | 2 | Read views |
| Notifications | 2 | List; process queue |
| Policies | 1 | Read, preview, publish |
| Staff | 3 | List and change; invite; re-issue invite |
| Overview, health, audit | 3 | Role-aware counts; checks; audit trail |

### Admin console (staff only)

| Section | What it does | Value |
|---|---|---|
| Overview | Role-aware home with counts | Quick status |
| Leads | List, filter, change status, CSV export with a fresh second-factor check, hourly export limit, and spreadsheet-formula guard | Works the pipeline safely |
| Privacy requests | Read view of requests (write actions not yet built) | Compliance tracking |
| Consent | Read view of consent records | Proof of consent |
| Notifications (outbox) | Shows queued lead notifications and processes them | Staff are alerted to new leads |
| Policies | Read, version history, preview, publish (publisher is the signed-in person) | Controlled legal changes |
| System health | Service and data checks | Early warning |
| Staff | List, disable and restore, role change, invite by one-time link, re-issue link | Access control without shared passwords |
| Audit | Viewer for the audit trail | Accountability |

Also in the console: a reason and preview step before sensitive actions, a command palette, a first-use tour, shared states (loading, empty, error), toasts, a dark mode and an environment bar.

### Staff security features

Three roles with named permissions; password sign-in with lockout; time-based second factor with backup codes; step-up re-check for sensitive actions; session expiry with a warning; one-time invite links; a command-line tool to reset a staff member's second factor.

### Notifications and files

- Notifications: in-app only for staff (the notifications section). A webhook channel for lead alerts is built and optional; it is not enabled by default. Email, SMS and push are not built.
- Files and media: no user uploads. Static brand images and Arabic fonts are served with the app. The only generated file is the leads CSV export.

## Development Journey

The work followed five phases.

- **Foundation.** The site shell, the bilingual copy system, the legal centre, navigation, search and the first lead form. A first continuous-integration pipeline and the first end-to-end tests.
- **Core Product.** Product cards, package cards, the guide, consent and privacy requests, the lead notification queue, language and direction on the server, and the Back-button fix.
- **Expansion.** The admin console: staff accounts, roles, second factor, audit log with a hash chain, then sections for leads, privacy, consent, notifications, policies, health and staff, CSV export, invites.
- **Hardening.** Security headers, a content security policy with per-response nonces, rate limits, an identity-header fix, a build check that blocks development shortcuts, accessibility and performance checks in CI, a runtime pin after a production incident, acceptance tests for admin scenarios, and smoke and screenshot tests.
- **Production.** A full deploy with a state backup, database migrations, a stress smoke test of the real runtime, public checks, and a closeout checklist that marks each feature as built, merged, deployed and verified.

## Enhancements & Changes

**UX.** Home intro, scroll reveal, card glow, blurred header, section backgrounds, state art, product destination cards, honest "no match" search, a status help panel, consistent admin states, toasts and dialogs.

**Performance.** A layout-shift budget enforced in end-to-end tests, a mobile and desktop Lighthouse run in CI, pages that allow the browser back-forward cache, and a no-JavaScript render check.

**Security.** Security headers; a content security policy (report-only by default, enforce switch built, not yet enabled); rate limits on admin and public writes; second factor for admin roles; lockout; hash-chained audit; reason capture before sensitive actions; log redaction tests; a build scan that fails if test shortcuts ship.

**Data.** Ten migrations. The latest adds a unique waitlist entry per email and product, with a documented down script. A duplicate check runs before the unique index is applied.

**Integrations.** A lead-notification webhook that sends only an id and a type, never personal data. Product hand-off links that carry the language.

**Operations.** A deployment rule set: pre-check, full state backup, version check, smoke test, undo steps. A closeout checklist and a verification command list.

## Architecture

The site is one full-stack application. Pages are rendered on the server, a small request layer sets caching, language and security headers, and route handlers expose the API. Data lives in a SQL database accessed through a typed query layer. A queue table drives notifications.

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

Frontend, backend and data are wired in one process: screens call the site's own API over the same origin; the API uses the logic modules; the logic modules use the typed database layer. There is no separate backend service.

**Frontend.** Server-rendered React pages with client components for forms, the menu, the cookie banner, motion and the admin console. State is local React state and form state (a form library with schema validation); there is no global state library. Layout is responsive from phone to desktop, with a mobile menu and print styles. Design system: a vendored component kit (61 primitives) plus a token layer for motion, backgrounds and colours, and a dedicated admin set (buttons, dialogs, selects, toasts).

**Backend.** Logic modules by area: staff authentication (password, lockout, session, second factor, permissions, setup, invites), leads and export, privacy requests, consent, policies and legal text, audit, idempotency, rate limiting, outbox worker, health, overview, content and search.

## Technology Stack

| Technology | Why it fits |
|---|---|
| React 19 and a Next-style app router (via the vinext framework layer) | Server rendering for speed and search, one codebase for pages and API |
| TypeScript | Catches mistakes before release; types shared between screens and API |
| Tailwind CSS 4 and a shared interface kit | Consistent design, fast styling, right-to-left support |
| Drizzle ORM with SQLite-compatible SQL | Typed queries, simple migrations, no separate database server |
| Cloudflare-compatible runtime (wrangler, workerd) run locally on the server | Same runtime in tests and production; small footprint |
| Zod and React Hook Form | Input validation at every public boundary |
| Vitest | Fast unit tests with a fake database |
| Playwright and axe | Real-browser workflow and accessibility tests |
| Lighthouse | Performance measurement |
| GitHub Actions | Automated checks on every change |
| Gitleaks and npm audit | Secret and dependency scanning |

## Infrastructure & Deployment

- **Hosting model.** A single Linux virtual machine at a major cloud provider. A reverse proxy ends TLS and forwards to the application. The application runs as a system service managed by systemd and restarts on failure.
- **Containers.** Not used. The application runs directly under the service manager. This is a documented limit (see Risks).
- **Data location.** The SQL database is stored as local state on the same machine.
- **CI/CD.** Six automated jobs on every pull request and on main:
  1. Build: install, lint, type check, unit tests, build, and the no-shortcuts check (blocking).
  2. Secret scan (blocking).
  3. Dependency scan for high-severity production issues (blocking).
  4. End-to-end tests against a freshly migrated database, with screenshots saved for review (blocking).
  5. Accessibility scan in English and Arabic (report-only).
  6. Lighthouse on mobile and desktop (report-only).

  Deployment is a manual, scripted step run by the owner, not automatic.
- **Environments.** Local development, CI (random per-run secrets, never committed), and production. A separate staging host does not exist yet.
- **Backups and rollback.** Before each deploy the whole local state folder is copied and compared byte for byte. Rollback is: stop, restore that folder, return to the previous version, rebuild, start. The rule was written after a runtime upgrade once broke local data; the runtime is now pinned to a tested version.
- **Monitoring and logging.** A smoke test hits key pages 250 times against the real runtime after each deploy, and an audit-chain verify tool checks log integrity. Application logs redact personal data (tested). External monitoring and error tracking are not in place yet.
- **Security scanning.** Secret scan and dependency audit in CI, both blocking.

## Data Model Overview

Thirteen tables:

| Group | Tables | Role |
|---|---|---|
| Leads | enquiries, guide signals | Enquiries and waitlist rows (one per email and product for waitlist); anonymous product-intent signals |
| Content feedback | content feedback | Visitor feedback on content pages |
| Reliability | idempotency keys, outbox events | Safe retries; queued notifications |
| Privacy | consent events, privacy requests, policy publications | Consent proof, data-rights requests, published policy versions |
| Staff | staff users, backup codes, invites, sessions | Accounts, second factor, one-time invites, sign-in sessions |
| Accountability | admin audit | Append-only log where each row is chained to the one before it |

Relationships are simple: staff users own sessions, backup codes and invites; audit rows reference the acting staff member; enquiries link to a product and a kind. Accounts, plans and payments of the products are not modelled here.

Migrations: ten ordered SQL files, applied to a fresh database in CI and before each deploy, with a down script for the latest. Caching: no application cache layer; pages set browser and shared-cache rules per request. Storage: the local database only; no object storage.

## Integrations & Third-party Services

- Four product sites, reached by links that carry the visitor's language.
- A lead notification webhook (optional, off unless configured, sends only an id and a type).
- Fonts are served by the site itself (no third-party font host), and the content security policy allows only same-origin loading.
- GitHub for source control and CI, with a secret scanner action.
- Authentication providers: none; staff sign-in is built in.
- Not integrated: email or SMS provider, push, analytics script, payment provider, AI model. They are not part of the live site.

## Security & Data Protection

- **Authentication.** Staff sign in with a passphrase and a time-based second factor. Admin and super admin roles require it. Lockout slows guessing.
- **Roles.** Super admin, admin and lead inbox agent, each with named permissions checked on every route. Test matrices cover role-by-route combinations.
- **Sensitive actions.** Need a fresh second-factor check and a written reason. CSV export is rate limited and guarded against spreadsheet formula injection.
- **Audit.** Every sensitive action is logged in a hash-chained table, and a tool verifies the chain.
- **Data handling.** Guide messages are never stored. The webhook carries no personal data. Logs and public policy output are redacted (tested).
- **Browser protection.** Security headers, per-response script nonces, framing denied, staff pages never cached or indexed.
- **Secrets.** Kept in server environment only, never in the repository. A blocking secret scan and a build check enforce this.
- **Dependencies.** A blocking audit for high-severity production issues. Some advisories in local runtime tooling remain open on purpose (see Risks).
- **Built, not yet enabled.** Content policy enforce mode. Branch protection and an off-server audit copy are open.

## Performance & Scalability

- Pages are server-rendered. Caching rules allow the browser back-forward cache while stopping shared caches from mixing languages.
- A layout-shift budget is a blocking test; Lighthouse runs on mobile and desktop in CI (report-only).
- Known gap: the mobile Lighthouse score is below the target budget (0.63 against 0.85). It is on the Roadmap.
- Scalability is bounded by the single-machine, local-database design. It fits a marketing and lead site with modest write volume. Growth beyond one machine needs a managed database and a staging host.

## Quality & Engineering Practices

- **Tests.** 92 unit test files (748 declared cases) and 20 end-to-end files (85 browser tests) covering workflows, accessibility, Arabic, security headers, navigation, no-JavaScript render, performance budget, link checks and screenshots.
- **Automated checks.** Lint, type check, build, no-shortcuts scan, secret scan, dependency scan, accessibility and Lighthouse on every change.
- **Review gate.** No change reaches main without green CI and a reviewer's approval. Anything touching users, admin, money or data also goes to three independent judges (security, engineering, product) before merge. Heads of reviewed changes are frozen while judges read them.
- **Process.** Small pull requests, a template, deployment sheets with undo steps, and a closeout checklist that separates built, merged, deployed and verified.

## Scale of the Work

| Measure | Count |
|---|---|
| Merged pull requests | 90 |
| Commits on main | 346 |
| Tracked files | 453 |
| Route files / handlers | 36 / 43 |
| Screens | 27 |
| Admin sections / components | 9 / 21 |
| Database tables / migrations | 13 / 10 |
| Unit test files / declared cases | 92 / 748 |
| End-to-end files / tests | 20 / 85 |
| Documentation files | 26 |

This is a substantial build for a single site. It carries a full staff identity system with second factor, a tamper-evident audit trail, consent and privacy handling, bilingual content with parity tests, and a deployment process shaped by a real incident. Every change passed an automated and a human gate.

## Key Facts at a Glance

| Fact | Value |
|---|---|
| Languages | 2 (English, Arabic with right-to-left) |
| Products routed to | 4 |
| Screens | 27 |
| Policy types | 7 |
| Staff roles | 3 |
| Admin sections | 9 |
| API route files / handlers | 36 / 43 |
| Database tables / migrations | 13 / 10 |
| Unit cases / browser tests | 748 / 85 |
| CI jobs | 6 (4 blocking; accessibility and Lighthouse report-only) |
| Merged PRs / commits | 90 / 346 |
| Payments | Not part of this site |

## Current Status

**Production.** The public site, lead capture, legal centre and admin console are deployed. The home page and lead validation are verified live. Browser checks of the admin screens and of every page's canonical link are still pending an owner walkthrough, so those rows are deployed but not yet marked verified. Smoke and screenshot tests merged after the last deploy are test-only.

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
- **No scheduled jobs.** The notification queue is processed by an admin action, not by a timer.
- **Open review follow-ups.** Low and medium items, including an incorrect page address tag on info pages and mobile Lighthouse under budget.
- **Branch protection not enabled.** The review gate is a team rule, not yet enforced by the platform.
- **Built but off or not shown.** Content policy enforce mode, the waitlist form page, and admin write actions listed in the Roadmap.
- **Several product-card claims are deliberately empty** until the owner supplies facts.
