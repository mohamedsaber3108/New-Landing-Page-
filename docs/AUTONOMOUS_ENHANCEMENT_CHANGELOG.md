# Enhancement changelog

## landing/final-decisions (2026-12-15)

Added
- `/changelog` page from real merged PRs (`lib/marketing/changelog.ts`), linked in the footer Resources column and the human sitemap, listed in `sitemap.xml`.
- Price cards on `/pricing` (published prices only).
- Docs top bar "Sign up" (to the create-an-account page) and sidebar "Learn" (USAM Edu, new tab).
- Own title, description, canonical and Open Graph for each of the 25 info pages, in English and Arabic.
- Twitter card on the home metadata.

Changed
- Metadata now always in `<head>` (`htmlLimitedBots: /.*/`); before, browsers and Googlebot got it in `<body>`.
- Header logo loads a 400 px copy (209 KB to 21 KB). Favicon 315 KB to 43 KB, cache key `?v=11`.
- `robots.txt` disallows `/api/` only.
- Arabic changelog wording without English words.

Removed
- `/preview`, `/preview/*`, `/design-check`, `components/marketing/`, `lib/marketing/{copy,page-labels,pages,routes}.ts`, the `motion` package.

Tried and reverted (made scores worse, numbers in SEO_AND_PERFORMANCE_AUDIT.md)
- Preloading the Kufi heading font.
- A Docs-only Arabic face with `font-display: optional`.
- Removing the Arabic font preloads.

Owner steps (DEPLOYMENT_AND_ROLLBACK_GUIDE.md)
- Deploy, switch CSP to enforce, reboot the server.
