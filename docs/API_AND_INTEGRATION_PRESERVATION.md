# API and integration preservation

This branch changes no API route, no database schema and no admin flow.

`git diff --stat origin/main -- app/api lib/api db drizzle` is empty on `landing/final-decisions`.

Kept as is:
- Public: `/api/enquiries`, `/api/guide-signals`, `/api/v1/{products,faqs,search,status,consent,leads,feedback,legal,privacy-requests,content/pages,guide/resolve}`.
- Admin: `/api/v1/admin/*` (auth with MFA, staff invites, leads and export, outbox, audit, consent, policies, privacy requests, health, overview).
- `robots.txt` still disallows `/api/`. The `/preview` rule was removed because the pages are gone.

External links added: `https://edu.usamif.com/` (Docs "Learn", new tab, `rel="noopener noreferrer"`).

Admin e2e (`e2e/workflows.spec.mjs`, 4 tests) needs `E2E_ADMIN_TOKEN`, which only CI has. They did not run locally; CI runs them.
