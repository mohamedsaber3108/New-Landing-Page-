# Motion (LM-FE-03, LM-FE-22)

Values come from the shared kit copy `app/motion-tokens.css`. Do not edit that file.
`app/motion-ui.css` uses them and adds one token. Nothing here uses a new package.

## Tokens

| Use | Token | Value |
| --- | --- | --- |
| Hover and focus | `--usam-motion-duration-hover` | 160ms |
| Dialog | `--usam-motion-duration-dialog` | 200ms |
| Page fade, scroll reveal | `--usam-motion-duration-page-fade` | 250ms |
| Panel (menu, drawer, header) | `--usam-motion-duration-panel` (new) | 250ms |
| Standard curve | `--usam-motion-easing-standard` | cubic-bezier(0.22, 1, 0.36, 1) |
| Emphasised curve (drawer) | `--usam-motion-easing-drawer` | cubic-bezier(0.32, 0.72, 0, 1) |
| Dialog start scale | `--usam-motion-dialog-scale-from` | 0.96 |

Only transform and opacity move. Hover also changes colour, background and shadow.
No width, height, margin or top changes.

## Header

72px tall on screens wider than 720px. Solid at the top. When the page is scrolled
(more than 8px) it turns 85% see-through with a 16px blur. If the browser has no
`backdrop-filter`, it stays solid. `components/motion-effects.tsx` sets
`html[data-scrolled]`.

## Package card glow

A soft round light follows the pointer. The script sets only `--glow-x` and `--glow-y`.
It does not run for touch (`pointer: coarse`) or reduced motion. It never changes layout or focus order.

## Reduced motion

With `prefers-reduced-motion: reduce` the kit sets every duration to 0.01ms, the glow
is hidden, hover lift is off, and dialogs and drawers do not animate.

## Per page

| Page | Motion |
| --- | --- |
| Home | Intro, scroll reveal, hover on nav, cards and buttons, mega-menu, glow on package cards, Ask USAM drawer |
| About | Scroll reveal, hover, header blur |
| Contact | Hover, header blur, form focus, no reveal on the form |
| Explore | Hover on result cards, header blur |
| Legal | Hover on cards, header blur, cookie dialog; print shows everything |
| Admin | Short fades (150ms), card rise, toasts, modal, hover on buttons and tabs; no glow |

## Hero background (LM-FE-05)

The hero has two soft colour washes that drift sideways very slowly. One cycle is
32 seconds, back and forth, three passes and then it stops (`usam-hero-wash` in `app/backgrounds.css`). Only
`background-position` moves, only on the hero box, and only inside
`@media (prefers-reduced-motion: no-preference)`. With reduced motion the washes
stand still in the middle and no animation runs. The other sections have still
backgrounds. Colours and contrast are in `docs/backgrounds.md`.

## Known limits

Closing the mega-menu is instant. Add an exit animation if the panel stays mounted.
