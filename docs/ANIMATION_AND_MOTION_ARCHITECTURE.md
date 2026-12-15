# Animation and motion

Decision: CSS only. The `motion` package was removed in this branch together with the preview pages, its only users. Live pages never used it.

- Tokens: `app/motion-tokens.css` (shared kit) and `app/motion-ui.css`. Hover and focus 160 ms, dialog 200 ms, page fade and scroll reveal 250 ms. Full table in `docs/motion.md`.
- Pieces: `components/scroll-reveal.tsx` + `scroll-reveal.css`, `components/motion-effects.tsx`, `components/anim/` (success mark, empty state), `app/anim.css`, `app/backgrounds.css`.
- Reduced motion: 23 `prefers-reduced-motion` rules across `app/` and `components/` turn transitions and animations off.
- Tests: `e2e/scroll-reveal.spec.mjs`, `e2e/state-anim.spec.mjs`, `e2e/home-intro.spec.mjs` passed in this session.
