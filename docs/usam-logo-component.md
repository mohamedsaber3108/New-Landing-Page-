# USAM logo component (owner order 017)

One logo for every USAM site: `components/usam-logo.tsx`, `components/usam-logo.css` and two PNGs. Use the PNGs as they are. Do not trace or redraw them as SVG.

## Copy it to another USAM site (no edits)

1. Copy these files to the same paths, unchanged:
   - `components/usam-logo.tsx`
   - `components/usam-logo.css`
   - `public/brand/usam-logo.png` (full logo, 900 × 491 px)
   - `public/brand/usam-navigation-logo.png` (nav logo, 1000 × 559 px)
   - `test/usam-logo.test.ts` (component-only; it imports only the component and its CSS)
2. Import the CSS once in your root layout: `import "../components/usam-logo.css";` (fix the path to your layout).
3. **Never edit the copies.** A change goes into this repo first, then is copied again, so every site stays the same. The pixel sizes in `USAM_LOGO_FILES` must match the PNGs. The copied test checks this against the PNG headers.

`test/landing-logo.test.ts` is for this landing site only. Do not copy it.

## Use it

```tsx
import { UsamLogo } from "@/components/usam-logo";
import Link from "next/link"; // or your site's own link component

<UsamLogo variant="nav" height={48} href="/" linkAs={Link} locale="en" priority />  // header
<UsamLogo variant="full" height={44} />                                             // footer
<UsamLogo tone="light" />                                                           // always white, e.g. on a dark hero
```

## Props

| prop | values | default | what it does |
|---|---|---|---|
| `variant` | `"full"` \| `"nav"` | `"full"` | Which PNG: the full logo or the navigation logo. |
| `height` | number (CSS px) | `48` | Height. Width is worked out from the PNG ratio. Both are always set on the `<img>`, so the page does not jump when it loads. |
| `tone` | `"auto"` \| `"dark"` \| `"light"` | `"auto"` | `auto` is black, or white inside a `usam-dark` wrapper. `dark` is always black. `light` is always white. |
| `className` | string | none | Extra classes on the wrapper (`<span>`, or the link with `href`). |
| `priority` | boolean | `false` | `true` loads at once with high fetch priority (use it in the header). `false` loads lazily. |
| `href` | string | none | Wraps the logo in a link named "USAM home" (Arabic: "الصفحة الرئيسية لـ USAM"). |
| `linkAs` | component | plain `<a>` | Your site's link component, so the logo link uses the same navigation as your other links (for example `next/link`). It gets `href`, `className`, `aria-label` and `children`. |
| `locale` | `"en"` \| `"ar"` | `"en"` | Language of the link name. |

The image alt text is always "USAM".

## Dark mode, with no edits

Use either of these:
- Put class `usam-dark` on any wrapper that has a dark background. On this site, `.usam-app` gets it when the theme is dark. Every `tone="auto"` logo inside turns white.
- Or pass `tone="light"` to one logo.

The PNGs are black on a solid white background, with no transparency.
- **Light:** `mix-blend-mode: multiply` makes the white disappear.
- **Dark:** `filter: invert(1)` makes the logo white on black, and `mix-blend-mode: screen` makes the black disappear. The result is a white logo with no box.

## Forced colours (Windows High Contrast)

`components/usam-logo.css` already has this rule, so copying the file is enough:

```css
@media (forced-colors:active){.usam-logo img{mix-blend-mode:normal!important;filter:none!important;forced-color-adjust:none;background:#fff}}
```

In forced-colours mode, blending against the system colours could hide the logo. The rule turns blend and filter off and keeps the PNG's own white box, so the strokes always show: black on white.

## Where it is used on the landing site

- Site header (nav logo, home link through `./nav-link`): every page.
- Site footer (full logo): every page.
- `/admin` header (nav logo, no link).
