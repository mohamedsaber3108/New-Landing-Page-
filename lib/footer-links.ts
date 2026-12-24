// Real external destinations shown in the footer. Product links come from data/products.ts.
// Every URL here was given by the owner (2026-12-10) or answers 200 with real
// content. Do not add a channel without a real URL: no "#" and no invented links.

export type SocialLink = { id: "linkedin" | "facebook" | "instagram"; label: string; href: string };

/** Owner decision: LinkedIn, Facebook and Instagram only (no X, YouTube, GitHub or Community). */
export const SOCIAL_LINKS: SocialLink[] = [
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/company/usamif/" },
  { id: "facebook", label: "Facebook", href: "https://www.facebook.com/USAM23" },
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/usam_33/" },
];
