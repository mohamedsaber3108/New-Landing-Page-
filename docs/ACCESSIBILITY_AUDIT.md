# Accessibility audit

Measured in this session on `landing/final-decisions` (local build, Lighthouse 12.6.1 mobile, median of 3):

| Page | Lighthouse accessibility |
|---|---|
| Arabic `/docs` | 100 |
| Arabic `/docs/getting-started/what-is-usam` | 96 |
| Arabic `/docs/getting-started/choose-your-platform` | 96 |
| English `/docs` | 100 |
| English `/docs/getting-started/what-is-usam` | 96 |

Automated checks that passed: `e2e/a11y-pages.spec.mjs` (axe-core 4.10.2), `e2e/nav-a11y.spec.mjs` (keyboard, focus, menus), `e2e/no-js.spec.mjs` (23 checks: pages work without JavaScript), the axe check inside the privacy form test runs in CI only (admin token).

New in this branch:
- "Learn" is a real link with visible text; its icon is `aria-hidden`.
- "Sign up" is a link (not a button) with visible text; it uses `--surface` text on an `--ink` background, the body-text pair reversed.
- Changelog dates use `<time datetime>`.

Not done: a manual screen reader pass (VoiceOver, TalkBack). Recommended before the next large content change.
