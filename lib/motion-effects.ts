// LM-FE-22: small helpers for the header scroll flag and the package-card glow.
// The glow sets only CSS variables. Nothing else on the element is touched.
export const GLOW_SELECTOR = ".package-card";
export const HEADER_SCROLL_PX = 8;

type MatchMedia = (query: string) => { matches: boolean };

/** Glow runs only for a fine pointer and no reduced-motion preference. */
export function glowAllowed(matchMedia: MatchMedia): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (matchMedia("(pointer: coarse)").matches) return false;
  return true;
}

export type GlowTarget = {
  getBoundingClientRect(): { left: number; top: number };
  style: { setProperty(name: string, value: string): void };
};

/** Pointer position inside the card, as two CSS variables. */
export function setGlowVars(card: GlowTarget, clientX: number, clientY: number): void {
  const box = card.getBoundingClientRect();
  card.style.setProperty("--glow-x", `${Math.round(clientX - box.left)}px`);
  card.style.setProperty("--glow-y", `${Math.round(clientY - box.top)}px`);
}

export function isScrolled(scrollY: number): boolean {
  return scrollY > HEADER_SCROLL_PX;
}
