# Website audit (usamif.com landing)

Date: 2026-12-15. Base: `origin/main` 078c61c (live, PR #101). Branch: `landing/final-decisions`.
Every number here was measured on this branch or on 078c61c in this session. Nothing is estimated.

## What the site is

- Stack: vinext (Next.js App Router on Vite), React, served by wrangler/workerd behind nginx on one EC2 host (service `usam`, port 8787).
- Public routes: home, 25 info routes from `data/products.ts`, Docs portal (`/docs`, 55 pages per language), admin (`/admin`), JSON API under `/api/`.
- Languages: English and Arabic (RTL). Locale is a cookie (`usam-locale`), same URLs for both.

## Items the owner listed, with the final decision

| Item | Decision | Status |
|---|---|---|
| Docs "Sign up" | Links to `/docs/getting-started/create-an-account` (lists the sign-up link of each platform). | IMPLEMENTED, TESTED |
| Docs "Learn" | Opens USAM Edu (`https://edu.usamif.com/`) in a new tab. | IMPLEMENTED, TESTED |
| Prices for Edu, Jobs, Kids | No published prices exist. The card links to each platform's own pricing page. No invented numbers. | IMPLEMENTED (already live), TESTED |
| Preview pages (`/preview/*`, `/design-check`) | Deleted. Useful parts moved to live pages: real changelog at `/changelog`, price cards on `/pricing`. `motion` package removed. | IMPLEMENTED, TESTED |
| Arabic Docs mobile score 90 | Not reached. Three font experiments made it worse and were reverted. Image bytes cut (favicon 315 KB to 43 KB, header logo 209 KB to 21 KB). No score gain is claimed. | PENDING (see SEO_AND_PERFORMANCE_AUDIT.md) |
| CSP report-only | Enforce mode passed: 0 violations on 336 page visits. Owner switches it on with one step (DEPLOYMENT_AND_ROLLBACK_GUIDE.md). | TESTED, waiting for the owner step |
| Server reboot | Safe procedure written (snapshot, reboot, checks). Only the owner can run it. | Owner step |

## Findings found during this pass

- SEO, fixed: description, canonical and Open Graph were streamed into `<body>` for browsers and Googlebot (checked on live). Now in `<head>` for all. Each info page also gets its own title and description. Lighthouse SEO went from 91 to 100.

- Arabic home at 360 px: CLS 0.1609 in local e2e (`e2e/perf-budget.spec.mjs`). Same value on 078c61c, with CSP enforced and report-only, so it is not from this branch. CI passed on #101, so it depends on the local fonts. Listed as opportunity O-03.
- Lint: 0 errors, 115 warnings, all already on main.

See TOP_20_PLUS_ENHANCEMENT_OPPORTUNITIES.md for the ranked list.
