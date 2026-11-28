# USAM logo component (owner order 017)

One logo for every USAM site: `components/usam-logo.tsx` plus two PNGs. Use the PNGs as they are. Do not trace or redraw them as SVG.

## Copy it to another USAM site

1. Copy these three files to the same paths:
   - `components/usam-logo.tsx`
   - `public/brand/usam-logo.png` (full logo, 900 × 491 px)
   - `public/brand/usam-navigation-logo.png` (nav logo, 1000 × 559 px)
2. Copy the `.usam-logo` CSS lines from `app/globals.css` into the site's global CSS:

   ```css
   .usam-logo{display:inline-flex;align-items:center;flex:0 0 auto;line-height:0}
   .usam-logo img{display:block;max-width:100%;mix-blend-mode:multiply}
   .theme-dark .usam-logo img{filter:invert(1);mix-blend-mode:screen}
   ```

   Change `.theme-dark` to the class your site puts on a dark-mode wrapper. If the site has no dark mode, keep only the first two lines.
3. Never edit the copies. A change goes into this repo first, then is copied again, so every site stays the same. The pixel sizes in `USAM_LOGO_FILES` must match the PNGs. `test/usam-logo.test.ts` checks this against the file headers: copy that test too.

## Use it

```tsx
import { UsamLogo } from "@/components/usam-logo";

<UsamLogo variant="nav" height={48} href="/" locale="en" priority />   // header
<UsamLogo variant="full" height={44} />                                // footer
<UsamLogo tone="light" />                                               // always white, e.g. on a dark hero
```

## Props

| prop | values | default | what it does |
|---|---|---|---|
| `variant` | `"full"` \| `"nav"` | `"full"` | Which PNG: the full logo or the navigation logo. |
| `height` | number (CSS px) | `48` | Height. Width is worked out from the PNG ratio. Both are always set on the `<img>`, so the page does not jump when it loads. |
| `tone` | `"auto"` \| `"dark"` \| `"light"` | `"auto"` | `auto` follows the CSS above (black on light, white under `.theme-dark`). `dark` is always black. `light` is always white. |
| `className` | string | none | Extra classes on the wrapper (`<span>`, or `<a>` with `href`). |
| `priority` | boolean | `false` | `true` loads at once with high fetch priority (use it in the header). `false` loads lazily. |
| `href` | string | none | Wraps the logo in a link named "USAM home" (Arabic: "الصفحة الرئيسية لـ USAM"). |
| `locale` | `"en"` \| `"ar"` | `"en"` | Language of that link name. |

The image alt text is always "USAM".

## How dark mode works

The PNGs are black on a solid white background, with no transparency.
- **Light pages:** `mix-blend-mode: multiply` makes the white disappear.
- **Dark pages:** `filter: invert(1)` makes the logo white on black, and `mix-blend-mode: screen` makes the black disappear. The result is a white logo with no box.

## Where it is used on the landing site

- Site header (nav logo, home link): every page.
- Site footer (full logo): every page.
- `/admin` header (nav logo, no link).
