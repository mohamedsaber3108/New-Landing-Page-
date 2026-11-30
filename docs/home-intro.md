# Home intro storyboard (LND-FE-04, LM-FE-02)

Five seconds, once per visit, home page only. CSS only: no video, no WebGL, no new dependency.
All times are fractions of `--usam-motion-duration-hero` (shared kit: 5000 ms).

| Time | What moves | How |
|---|---|---|
| 0.0 s | Kicker line ("The smart gateway...") | fades in, rises 16 px |
| 0.2 s | Main heading | rises 16 px; never fades, so first paint is not delayed |
| 1.2 s | Intro paragraph | fades in, rises |
| 1.9 s | The two buttons | fade in, rise |
| 2.6 s | "How you start" card | fades in, rises |
| 3.2 / 3.8 / 4.4 s | Steps 01, 02, 03 | each fades in, rises |
| 5.0 s | End | the Skip button goes away |

Rules
- Plays when the visitor arrives from outside the site or types the address. Not on reload, Back/Forward, or a link from another USAM page. Nothing is stored.
- "Skip intro" / "تخطي المقدمة" button (bottom, end side) and the Esc key end it at once.
- Reduced motion, print, no JavaScript: no intro, everything shows at once.
- Opacity and transform only: no layout shift. Vertical motion only, so RTL and LTR are the same.
