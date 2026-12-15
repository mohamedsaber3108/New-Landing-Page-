// The one USAM logo for every USAM site (owner order 017).
//
// Renders the committed PNGs as a plain <img> with width and height always
// set (no layout shift). Styles: components/usam-logo.css (import it once in
// the root layout). Dark backgrounds: put class "usam-dark" on any ancestor,
// or pass tone="light". Copy guide: docs/usam-logo-component.md; copy this
// file, the CSS file and the two PNGs unchanged. Do not trace or redraw as SVG.

import type { ComponentType, ReactNode } from "react";

/** Real pixel sizes, read from the PNG IHDR headers. */
export const USAM_LOGO_FILES = {
  full: { src: "/brand/usam-logo.png", width: 900, height: 491 },
  nav: { src: "/brand/usam-navigation-logo.png", width: 1000, height: 559 },
} as const;

/** The same artwork scaled to 400px wide (no redraw): enough for an 86px header logo at 4x density, 20 KB instead of the full file. */
const SMALL_FILES: Partial<Record<keyof typeof USAM_LOGO_FILES, { src: string; width: number }>> = {
  nav: { src: "/brand/usam-navigation-logo-400.png", width: 400 },
};

/** What a site's own link component must accept (next/link and plain-anchor wrappers do). */
export type UsamLogoLinkProps = { href: string; className?: string; "aria-label"?: string; children?: ReactNode };

export type UsamLogoProps = {
  /** "full" = main logo, "nav" = navigation logo. Default "full". */
  variant?: "full" | "nav";
  /** Height in CSS px; width follows the PNG ratio. Default 48. */
  height?: number;
  /** "auto" follows a "usam-dark" ancestor; "dark" = always black; "light" = always white. */
  tone?: "auto" | "dark" | "light";
  className?: string;
  /** Above the fold (header): load now and fetch with high priority. */
  priority?: boolean;
  /** When set, the logo is a link with the accessible name "USAM home". */
  href?: string;
  /** The site's link component (soft navigation, prefetch). Default: a plain <a>. */
  linkAs?: ComponentType<UsamLogoLinkProps>;
  /** Language of the link name. Default "en". */
  locale?: "en" | "ar";
};

const HOME_NAME = { en: "USAM home", ar: "الصفحة الرئيسية لـ USAM" } as const;

function PlainLink(props: UsamLogoLinkProps) {
  return <a {...props} />;
}

export function UsamLogo({ variant = "full", height = 48, tone = "auto", className, priority = false, href, linkAs: LinkComponent = PlainLink, locale = "en" }: UsamLogoProps) {
  const file = USAM_LOGO_FILES[variant];
  const width = Math.round((height * file.width) / file.height);
  const classes = ["usam-logo", `usam-logo-${variant}`, tone === "auto" ? "" : `usam-logo-${tone}`, className].filter(Boolean).join(" ");
  const img = (
    // Plain <img> on purpose: no image loader under vinext, and the PNG is small.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={SMALL_FILES[variant]?.src ?? file.src}
      width={width}
      height={height}
      alt="USAM"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  );
  if (!href) return <span className={classes}>{img}</span>;
  // The link name replaces the image name, so screen readers hear "USAM home" once.
  return <LinkComponent href={href} className={classes} aria-label={HOME_NAME[locale]}>{img}</LinkComponent>;
}
