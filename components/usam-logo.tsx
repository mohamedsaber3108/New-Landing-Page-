// The one USAM logo for every USAM site (owner order 017).
//
// Renders the committed PNGs as a plain <img> with width and height always
// set (no layout shift). The PNGs are black on an opaque white background:
//   - light backgrounds: mix-blend-mode multiply hides the white;
//   - dark backgrounds: invert + screen shows a white logo and hides the box.
// tone "auto" follows a `.theme-dark` ancestor (CSS in app/globals.css,
// ".usam-logo" rules); "dark" is always black, "light" always white.
// Copy guide: docs/usam-logo-component.md. Do not trace or redraw as SVG.

import type { CSSProperties } from "react";

/** Real pixel sizes, read from the PNG IHDR headers. */
export const USAM_LOGO_FILES = {
  full: { src: "/brand/usam-logo.png", width: 900, height: 491 },
  nav: { src: "/brand/usam-navigation-logo.png", width: 1000, height: 559 },
} as const;

export type UsamLogoProps = {
  /** "full" = main logo, "nav" = navigation logo. Default "full". */
  variant?: "full" | "nav";
  /** Height in CSS px; width follows the PNG ratio. Default 48. */
  height?: number;
  /** "auto" follows the page theme; "dark" = black logo; "light" = white logo. */
  tone?: "auto" | "dark" | "light";
  className?: string;
  /** Above the fold (header): load now and fetch with high priority. */
  priority?: boolean;
  /** When set, the logo is a link with the accessible name "USAM home". */
  href?: string;
  /** Language of the link name. Default "en". */
  locale?: "en" | "ar";
};

const HOME_NAME = { en: "USAM home", ar: "الصفحة الرئيسية لـ USAM" } as const;

const TONE_STYLE: Record<"dark" | "light", CSSProperties> = {
  dark: { filter: "none", mixBlendMode: "multiply" },
  light: { filter: "invert(1)", mixBlendMode: "screen" },
};

export function UsamLogo({ variant = "full", height = 48, tone = "auto", className, priority = false, href, locale = "en" }: UsamLogoProps) {
  const file = USAM_LOGO_FILES[variant];
  const width = Math.round((height * file.width) / file.height);
  const classes = ["usam-logo", `usam-logo-${variant}`, className].filter(Boolean).join(" ");
  const img = (
    // Plain <img> on purpose: no image loader under vinext, and the PNG is small.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={file.src}
      width={width}
      height={height}
      alt="USAM"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      style={tone === "auto" ? undefined : TONE_STYLE[tone]}
    />
  );
  if (!href) return <span className={classes}>{img}</span>;
  // The link name replaces the image name, so screen readers hear "USAM home" once.
  return <a href={href} className={classes} aria-label={HOME_NAME[locale]}>{img}</a>;
}
