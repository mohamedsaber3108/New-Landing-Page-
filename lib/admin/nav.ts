// Admin navigation: sections, the permission each needs, their URL, and the side bar groups.
// Pure data, safe in the browser bundle. Nothing personal is ever in a URL: only these fixed names.
import type { Permission } from "@/lib/api/staff-permissions";

export type AdminSection =
  | "overview" | "leads" | "privacy"
  | "pages" | "announcements" | "products" | "plans" | "switches" | "feedback"
  | "policies" | "consent"
  | "staff" | "roles"
  | "health" | "outbox" | "audit"
  | "account";

export type AdminGroup = "home" | "inbox" | "website" | "legal" | "team" | "system" | "me";

/** The one section -> permission map (null = every signed-in staff member). test/admin-layout.test.ts checks it and every render guard in admin-app.tsx. */
export const SECTION_PERMISSION: Record<AdminSection, Permission | null> = {
  overview: null,
  leads: "leads:view", privacy: "privacy_requests:view",
  pages: "pages:view", announcements: "pages:view", products: "health:view", plans: "pricing:view", switches: "flags:view", feedback: "pages:view",
  policies: "policies:view", consent: "consent:view",
  staff: "staff:view", roles: "staff:view",
  health: "health:view", outbox: "outbox:view", audit: "audit:view",
  account: null,
};

/** URL name of each section: /admin/<slug>. */
export const SECTION_SLUG: Record<AdminSection, string> = {
  overview: "overview", leads: "leads", privacy: "privacy-requests",
  pages: "pages", announcements: "announcements", products: "products", plans: "plans", switches: "site-switches", feedback: "page-feedback",
  policies: "policies", consent: "consent-records",
  staff: "staff", roles: "roles",
  health: "status", outbox: "email-queue", audit: "activity-log",
  account: "my-account",
};

export const NAV_GROUPS: { id: AdminGroup; sections: AdminSection[] }[] = [
  { id: "home", sections: ["overview"] },
  { id: "inbox", sections: ["leads", "privacy"] },
  { id: "website", sections: ["pages", "announcements", "products", "plans", "switches", "feedback"] },
  { id: "legal", sections: ["policies", "consent"] },
  { id: "team", sections: ["staff", "roles"] },
  { id: "system", sections: ["health", "outbox", "audit"] },
  { id: "me", sections: ["account"] },
];

export function adminNavGroups(permissions: readonly Permission[]): { id: AdminGroup; sections: AdminSection[] }[] {
  const allowed = (s: AdminSection) => { const p = SECTION_PERMISSION[s]; return p === null || permissions.includes(p); };
  return NAV_GROUPS
    .map((g) => ({ id: g.id, sections: g.sections.filter(allowed) }))
    .filter((g) => g.sections.length > 0);
}

export function sectionPath(s: AdminSection): string {
  return s === "overview" ? "/admin/overview" : `/admin/${SECTION_SLUG[s]}`;
}

/** "leads" -> "leads". Anything unknown (or empty) gives null. */
export function sectionFromSlug(slug: string | undefined): AdminSection | null {
  if (!slug) return null;
  const hit = (Object.keys(SECTION_SLUG) as AdminSection[]).find((s) => SECTION_SLUG[s] === slug);
  return hit ?? null;
}

/** "/admin/leads" -> "leads"; "/admin" -> "overview"; an unknown path -> null. Trailing slash allowed. */
export function sectionFromPathname(pathname: string): AdminSection | null {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts[0] !== "admin") return null;
  if (parts.length === 1) return "overview";
  if (parts.length === 2) return sectionFromSlug(parts[1]);
  if (parts.length === 3 && parts[1] === "leads" && leadIdFromPathname(pathname) !== null) return "leads";
  return null;
}

/** P1.5: what the page-header action does. "focus" moves to the screen's main control; "reload" loads a read-only screen again. */
export const MAIN_ACTION_KIND: Record<AdminSection, "focus" | "reload"> = {
  overview: "reload", leads: "focus", privacy: "focus", pages: "focus", announcements: "focus", products: "reload", plans: "reload",
  switches: "reload", feedback: "reload", policies: "reload", consent: "reload", staff: "focus", roles: "reload",
  health: "reload", outbox: "reload", audit: "reload", account: "focus",
};

/** P1.3: "/admin/leads/42" -> 42. A number only, nothing personal. Anything else gives null. */
export function leadIdFromPathname(pathname: string): number | null {
  const m = /^\/admin\/leads\/([1-9]\d{0,9})\/?$/.exec(pathname);
  return m ? Number(m[1]) : null;
}
