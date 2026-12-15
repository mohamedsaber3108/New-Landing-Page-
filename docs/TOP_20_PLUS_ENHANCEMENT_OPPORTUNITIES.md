# Enhancement opportunities

Classification: DONE (in this branch), OWNER (needs an owner step), NEXT (worth a PR), LATER (low value now), NO (decided against).
Effort: S under a day, M a few days.

| # | Opportunity | Evidence | Class | Effort |
|---|---|---|---|---|
| O-01 | Remove preview pages and the `motion` package | They duplicated live pages | DONE | S |
| O-02 | Real changelog page `/changelog` | Built from merged PRs only | DONE | S |
| O-03 | Arabic home CLS at 360 px | 0.1609 locally, same on main; CI passed | NEXT: reserve heading space or match fallback font metrics (`size-adjust`) | S |
| O-04 | Arabic Docs mobile score under 90 | Medians 72-80 locally under host load 14-18 | NEXT: measure on PageSpeed Insights against live before changing code | M |
| O-05 | Switch CSP to enforce | 0 violations in 336 visits | OWNER | S |
| O-06 | Server reboot (pending kernel updates) | Owner report | OWNER | S |
| O-07 | Smaller header logo file | 209 KB to 21 KB | DONE | S |
| O-08 | Smaller favicon | 315 KB to 43 KB | DONE | S |
| O-09 | Docs "Sign up" and "Learn" links | Were placeholders | DONE | S |
| O-10 | Price cards on `/pricing` | Published prices only (`lib/marketing/prices.ts`) | DONE | S |
| O-11 | Edu, Jobs, Kids prices | None published | NO: never invent; link to each pricing page | - |
| O-12 | Docs JavaScript size (docs-shell chunk 53 KB, framework 58 KB) | Lighthouse treemap | NEXT: move search into a lazy island | M |
| O-13 | Lint warnings (115, 0 errors) | `npm run lint` | LATER | M |
| O-14 | Locale in the URL (`/ar/...`) for search engines | Locale is a cookie now; Google sees English only | NEXT: needs a routing decision by the owner | M |
| O-15 | `hreflang` alternates | Depends on O-14 | LATER | S |
| O-16 | Custom cursor | No measured user need, costs main thread, hurts touch and accessibility | NO | - |
| O-17 | Heavier motion (animation library) | Removed with O-01; CSS tokens already cover motion | NO | - |
| O-18 | Admin e2e locally | Needs `E2E_ADMIN_TOKEN` (CI only) | LATER | S |
| O-19 | Real user metrics (Web Vitals beacon to `/api/`) | Lab numbers only today | NEXT | M |
| O-20 | Docs content review by product owners | Content v2 from the owner, 55 pages | OWNER | M |
| O-21 | Uptime check outside the server | `/status` exists, no external probe | NEXT | S |
| O-22 | Automated Lighthouse in CI on a quiet runner | Local runs are noisy | NEXT | S |
| O-23 | Metadata streamed into `<body>` for browsers and Googlebot | curl on live: description at byte 40 118, `</head>` at 4 296 | DONE (`htmlLimitedBots: /.*/`) | S |
| O-24 | Info pages repeated the home title and description | 25 routes, one title | DONE (`routeMetadata`) | S |
| O-25 | `/pricing` intro says plans stay on product sites, while the page now shows published price cards | Copy in `data/products.ts` | NEXT: owner to approve new wording | S |
