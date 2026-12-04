# Section backgrounds (LM-FE-05)

CSS only, in `app/backgrounds.css`. No image file, no raster, no canvas, no WebGL,
no new package, no markup change. Colours are only the variables from
`app/globals.css`. Default taken, owner may change: the brand colour set is an
open owner decision.

## Layers

Each section has a soft gradient on its own box and a pattern on `::after`
(position absolute, inset 0, z-index -1, pointer-events none, `isolation: isolate`
on the section). The pattern is a small inline SVG used as a mask, so its colour
is a variable. No size, margin or padding is set, so nothing shifts.

| Section | Class | Gradient | Pattern | Colours |
| --- | --- | --- | --- | --- |
| Hero | `.hero-reframe` | two washes, 4% each, slow drift | dots, 24px | `--accent`, `--accent-2` |
| Products | `.platform-chapter` | top wash, 4% | diamond lattice, 28px | `--accent`; Career and Kids use `--accent-2` |
| Packages | `.packages-section` | top wash, 4% | plus signs, 32px | `--accent-2` |
| Contact and next step | `.finish-section` | bottom wash, 4% | rings, 40px | `--accent` wash, `--accent-2` pattern |
| Footer band | `.site-footer` | bottom wash, 3% | fine grid, 32px | `--accent` |

The contact details live in the footer and on the Contact page. The home page
closing band (`.finish-section`) is the contact route, so it carries the contact
background. The Contact page form is not changed.

## Motion

Hero only: 32 s, three passes then it stops, `background-position`, off under `prefers-reduced-motion`.
See `docs/motion.md`.

## Right to left

Every pattern is symmetric, so it needs no mirror. The second hero wash moves from
60% to 40% under `[dir="rtl"]`.

## Contrast

Worst case on any pixel: 8% `--accent` plus 4% `--accent-2` over `--surface`.

| Theme | Worst pair | Ratio |
| --- | --- | --- |
| Light | `--accent` #16736d text on the mix (about #e4eae4) | 4.66:1 |
| Dark | `--accent` #9bd2c8 text on the mix (about #1a322b) | 8.1:1 |

`--ink` and `--ink-soft` are higher in both themes. Cards, demos and forms have
their own solid background, so the layer is behind them. `test/backgrounds.test.ts`
recomputes this from `app/globals.css`.

Existing, not changed here: `.site-footer small` already uses `var(--ink-soft)`
(a later rule in app/globals.css overrides the old #6e8580), so it keeps 4.5:1 on the 3% footer tint.

## Limits

- Browsers without `mask-composite` show the gradients only.
- Print hides the patterns.
- If the owner picks new brand colours, change the variables; the patterns follow.
