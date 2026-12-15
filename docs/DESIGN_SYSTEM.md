# Design system

The site already has one. This file records it; this branch did not change it.

## Colour tokens (`app/globals.css`, `:root` and `.theme-dark`)

| Token | Light | Dark |
|---|---|---|
| `--ink` | `#092522` | `#eef7f5` |
| `--ink-soft` | `#365551` | `#b9d5d0` |
| `--surface` | `#f7f8f6` | `#061f1d` |
| `--surface-2` | `#edf2ef` | `#0b3632` |
| `--paper` | `#fff` | `#0d2e2b` |
| `--line` | `rgba(9,37,34,.13)` | `rgba(199,232,225,.15)` |
| `--accent` | `#16736d` | `#9bd2c8` |
| `--accent-2` | `#d7a842` | - |
| `--dark` | `#082f2c` | `#d9b04d` |

Other: `--radius: 18px`, `--shadow: 0 18px 50px rgba(6,37,34,.09)`.

## Type

- Latin: system stack (no web font download).
- Arabic body: Noto Sans Arabic 400 and 700; Arabic headings: Noto Kufi Arabic 700 (`app/fonts.css`, self-hosted, `font-display: swap`, Arabic `unicode-range` only).
- No letter-spacing on Arabic text (it breaks letter joins).

## Motion

Tokens in `app/motion-tokens.css` (shared kit, do not edit) and `app/motion-ui.css`. See `docs/motion.md` and ANIMATION_AND_MOTION_ARCHITECTURE.md.

## Docs portal

Own stylesheet `components/docs/docs.css`, same tokens, layout measured from Linear docs (sidebar 280 px, top bar 64 px).
