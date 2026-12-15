# SEO and performance audit

## Method

Lighthouse 12.6.1, mobile preset (simulated throttling), local production build on 127.0.0.1:8787, median of 3 runs per page. Locale set by cookie. Script: `lh.mjs` in the session scratch folder.

Caution: the build host was shared. Load average was 14 to 18 on 8 cores during the runs below. English `/docs` moved from 95 to 90 between runs with no English change, so differences of a few points are noise.

## Arabic Docs mobile score (target 90)

| Run | ar `/docs` | ar what-is-usam | ar choose-your-platform | en `/docs` | en what-is-usam |
|---|---|---|---|---|---|
| Baseline 078c61c | 78 | 84 | 87 | 95 | 92 |
| Preload Kufi heading font | 86 | 72 | 76 | - | - |
| Docs Arabic face with `font-display: optional` | 74 | 71 | 73 | - | - |
| No Arabic font preloads | 77 | 74 | 72 | 90 | - |
| This branch (fonts as on main, smaller images) | 77 | 80 | 79 | 90 | 93 |

All three font experiments were reverted. None helped.

LCP breakdown (what-is-usam, one run): Arabic LCP 3.4 s with TTFB 467 ms and render delay 2 951 ms; English LCP 3.6 s with render delay 3 087 ms. Main-thread work 1.9 s (ar) and 1.7 s (en). Largest files: framework chunk 58 KB, index chunk 54 KB, docs-shell chunk 53 KB, Arabic fonts 49 KB and 48 KB. Arabic pages load 438 KB in total, English 344 KB.

Decision: the target is not met and no score gain is claimed. Do not change fonts again on local numbers. Next step (O-04, O-22): measure on a quiet machine or with PageSpeed Insights, then work on JavaScript size (O-12).

## Bytes cut in this branch (measured file sizes)

| File | Before | After |
|---|---|---|
| `public/favicon.svg` | 315 607 B | 42 715 B |
| Header logo (`usam-navigation-logo.png` to `-400.png`) | 209 402 B | 20 724 B |
| `motion` package | removed from dependencies (it was only used by preview pages) | |

## Layout shift

Arabic home at 360 px: CLS 0.1609 in `e2e/perf-budget.spec.mjs`, the same on 078c61c. CI passed on #101. Opportunity O-03.

## SEO

Two problems found and fixed in this branch:

1. Metadata outside `<head>`. On live (checked with curl on usamif.com/docs), browsers and Googlebot got the description, canonical and Open Graph tags streamed into `<body>` (byte 40 118, while `</head>` is at byte 4 296). Bingbot got them in `<head>`. This is Next.js streaming metadata, which vinext copies. Search engines ignore a canonical outside `<head>`, and Lighthouse failed `meta-description`. Fix: `htmlLimitedBots: /.*/` in `next.config.ts` (the documented Next.js switch), so every client gets metadata in `<head>`. Our metadata is a locale lookup, so streaming saved nothing.
2. Every info page repeated the home title and description. Fix: `routeMetadata()` in `lib/site-metadata.ts` gives each of the 25 info routes its own title, description, canonical and Open Graph, in English or Arabic. Example: `/pricing` is "Plans live with the products that use them | USAM" and "الخطط تعيش داخل المنتجات | يوزام". Test: `test/route-metadata.test.ts` (unique titles, 52 checks).

Result: Lighthouse SEO went from 91 to 100 on all five Docs pages.

Other:
- `sitemap.xml` lists 82 URLs; `/changelog` added. `robots.txt` disallows `/api/` only (preview pages are gone, they now answer 404).
- Locale by cookie means search engines index English only (O-14).

## Lighthouse after the SEO fix (same method, host load 8.5)

| ar `/docs` | ar what-is-usam | ar choose-your-platform | en `/docs` | en what-is-usam |
|---|---|---|---|---|
| 86 | 85 | 85 | 94 | 94 |

Host load was lower than in the earlier runs (8.5 against 14-18), so this rise is not credited to any change. Arabic is still under 90.

## Live after PR 102 (2026-12-15, Lighthouse run from the build host against usamif.com)

| ar `/docs` | ar what-is-usam | ar choose-your-platform | en `/docs` | en what-is-usam |
|---|---|---|---|---|
| 86 | 83 | 82 | 91 | 90 |

Request order on live Arabic what-is-usam: the two preloaded Arabic fonts (48 KB and 49 KB) finished at 135 ms and 155 ms, before the CSS (222 ms); Lighthouse lists both CSS files as render blocking (920 ms and 470 ms). English pages have no font preloads.

## Font preloads removed (branch landing/perf-ar-docs-no-font-preload)

A/B on the local build, alternating builds, median of 3 per page, host load 13 to 22:

| Round | A: preloads (main) ar `/docs` / what-is-usam | B: no preloads ar `/docs` / what-is-usam |
|---|---|---|
| 1 | 81 / 80 | 90 / 91 |
| 2 | 82 / 80 | 80 / 75 |
| 3 | 80 / 80 | 84 / 86 |
| Mean | 80.5 | 84.3 |

B won 2 of 3 rounds and its mean is 3.8 points higher. The spread is wide because the host was loaded, so the gain is likely, not proven. Fonts still load from `app/fonts.css` with `font-display: swap`, so text paints in the system Arabic font first.
