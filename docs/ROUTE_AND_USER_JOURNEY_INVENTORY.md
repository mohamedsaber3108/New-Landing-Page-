# Routes and user journeys

Source of truth: `data/products.ts` (`routes`), `app/`, `lib/site.ts` (`SITEMAP_PATHS`).

## Public pages (English and Arabic, same URL, cookie `usam-locale`)

| Group | Routes |
|---|---|
| Home | `/` |
| Product | `/ecosystem`, `/explore`, `/how-it-works`, `/pricing`, `/changelog` (new) |
| Audiences | `/for-individuals`, `/for-enterprises`, `/government`, `/for-talent`, `/kids` |
| Company | `/about`, `/contact`, `/trust`, `/faq`, `/guide`, `/status`, `/sitemap` |
| Legal | `/legal`, `/privacy`, `/terms`, `/cookies`, `/refunds`, `/payments`, `/ai-use`, `/privacy-requests` |
| Docs | `/docs` and 55 pages per language under `/docs/<section>/<page>` |
| Staff | `/admin`, `/admin/setup` (login, MFA) |

Removed in this branch (now 404): `/preview`, `/preview/*`, `/design-check`.

## API (kept as is)

`/api/enquiries`, `/api/guide-signals`, `/api/v1/*` (products, faqs, search, status, consent, leads, feedback, legal, privacy-requests, content pages, guide resolve) and `/api/v1/admin/*` (auth, MFA, staff, leads, outbox, audit, consent, policies, privacy requests, health, overview). See API_AND_INTEGRATION_PRESERVATION.md.

## Main journeys

1. Visitor to platform: home, choose an audience or product, then the product site (edu, jobs, kids, freelancing, languages, communities subdomains).
2. Price check: `/pricing` shows published price cards; products without published prices link to their own pricing page.
3. Docs reader: `/docs`, search (MiniSearch, both languages), page, table of contents; "Sign up" goes to the create-an-account page; "Learn" opens USAM Edu.
4. Contact and enquiries: `/contact`, enterprise and government enquiry forms, stored and read back in admin.
5. Privacy request: `/privacy-requests` form, admin read-back.
6. What changed: footer Resources, then `/changelog`.
