# Testing and quality report

Branch `landing/final-decisions`, run on 2026-12-15 on the build host (local production build, `CSP_MODE=enforce`).

| Check | Command | Result |
|---|---|---|
| Unit and render tests | `npm test` | 97 files, 1377 tests, all passed |
| Types | `npx tsc --noEmit` | 0 errors |
| Lint | `npm run lint` | 0 errors, 115 warnings (all already on main) |
| Build | `npm run build` | passed |
| End-to-end, full suite | `npx playwright test --config e2e/playwright.config.mjs` | 251 tests: 242 passed, 3 skipped, 6 failed (see below) |
| Accessibility and nav e2e | `a11y-pages`, `nav-a11y`, `no-todo`, `security-headers` | 41 passed |
| CSP enforce sweep | `csp-sweep.mjs` (scratch) | 84 pages x EN/AR x 390/1280 px = 336 visits, 0 violations; the listener was shown to catch a planted violation |
| Deploy check function | `usam_check` from DEPLOYMENT_AND_ROLLBACK_GUIDE.md | passes on this build; on the current live site it fails on exactly the five things this branch fixes |

## The 6 e2e failures

| Test | Cause | Same on main? |
|---|---|---|
| `workflows.spec.mjs` contact, enterprise, government, privacy (4) | Need `E2E_ADMIN_TOKEN`, set only in CI | Yes, environment |
| `perf-budget.spec.mjs` CLS on Arabic home at 360 px | CLS 0.1609 | Yes: 0.1609 on 078c61c, with CSP enforce and report-only. CI passed on #101. Opportunity O-03 |
| `back-navigation.spec.mjs` Arabic Back/Forward | Scroll 475 against 400, under host load | Passed in the first full run and 21 of 21 on repeat; timing flake |

## Tests changed or added

- Added `test/route-metadata.test.ts`: each info page has its own title, description and canonical in both languages; titles are unique.
- `test/arabic-coverage.test.ts`: the LM-FE-23 rule now expects each info page's own title in the visitor's language (it used to require no title).
- `test/footer-columns.test.ts`: Resources includes `/changelog` after `/status`.
- `test/landing-logo.test.ts`: header logo file is `usam-navigation-logo-400.png`.
- `test/docs-shell.test.ts`: Sign up and Learn links.
- `test/no-todo.test.ts`, `e2e/no-todo.spec.mjs`: preview pages gone (404); the new pages have no TODO text.
- `e2e/route-smoke.spec.mjs`: selector for `/changelog`.
- Removed `test/marketing-preview.test.ts` with the preview pages.
- Snapshots (`test/__snapshots__/page-html-snapshot.test.ts.snap`): two new entries for `/changelog`, others re-hashed after the footer link and logo file change.

Not run: manual screen reader pass; real phones; Lighthouse on a quiet machine.
