# Responsive design

Breakpoints in use (`@media (max-width: …)` count in `app/` and `components/`):

| Width | Uses | Main effect |
|---|---|---|
| 1100 px | 3 | Home chapters tighter, price grid to 2 columns, Docs article drops the contents column |
| 1080 px | 2 | Site: desktop nav becomes the menu button, grids to 1-2 columns |
| 899 px | 1 | Home journey layout to one column |
| 768 px | 2 | Footer and Docs mobile menu (owner decision F2) |
| 720 px | 8 | Site phone layout: header 70 px, hero type sizes, footer 2 columns |
| 600 px | 3 | Small phones: narrower margins, price grid to 1 column, long headings wrap |

Checks that ran in this session:
- `e2e/screenshots.spec.mjs` (40 shots, phone and desktop, EN and AR) and `e2e/route-smoke.spec.mjs` (every route, EN and AR) passed.
- CSP sweep at 390 px and 1280 px on 84 pages.
- New `/changelog` list stacks to one column under 720 px.
