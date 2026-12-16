// LM-ADM-14: pure helpers for the command palette and the first-sign-in tour.
import { adminCopy, type AdminLocale, type AdminSection } from "./copy";

/** The one localStorage key for the tour (a JSON list of short staff tags that saw it, never e-mails). */
export const TOUR_KEY = "usam-admin-tour-v1";

/**
 * True when Ctrl+K (not Cmd+K) is pressed in a text field on a Mac: there it
 * is the system "delete to end of line", so the palette must not take it.
 */
export function ignoreMacCtrlK(event: { ctrlKey: boolean; metaKey: boolean; target: EventTarget | null }, platform: string): boolean {
  if (!event.ctrlKey || event.metaKey || !/mac/i.test(platform)) return false;
  const el = event.target as { tagName?: string; isContentEditable?: boolean; type?: string } | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? "").toLowerCase();
  return tag === "textarea" || (tag === "input" && !["checkbox", "radio", "button", "submit"].includes((el.type ?? "text").toLowerCase()));
}

/**
 * Lower case, no Arabic marks or tatweel, one alef form, single spaces.
 * R20 (PR 71 low): alef maqsura and ya, and ta marbuta and ha, also match
 * (people type them either way).
 */
export function normalizeQuery(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/[\u0622\u0623\u0625]/g, "\u0627")
    .replace(/\u0649/g, "\u064a")
    .replace(/\u0629/g, "\u0647")
    .replace(/\s+/g, " ")
    .trim();
}

export function sectionLabel(locale: AdminLocale, s: AdminSection): string {
  const t = adminCopy[locale];
  const labels: Record<AdminSection, string> = {
    overview: t.tabs.overview, leads: t.leads.tab, privacy: t.privacy.tab, consent: t.consent.tab, outbox: t.outbox.tab,
    policies: t.policies.tab, health: t.health.tab, staff: t.staff.tab, audit: t.audit.tab,
  };
  return labels[s];
}

/**
 * Keeps the given sections (already limited to what the role may open) whose
 * English or Arabic label holds every typed word. Never adds a section.
 */
export function filterSections(sections: readonly AdminSection[], query: string): AdminSection[] {
  const words = normalizeQuery(query).split(" ").filter(Boolean);
  if (words.length === 0) return [...sections];
  return sections.filter((s) => {
    const hay = normalizeQuery(`${sectionLabel("en", s)} ${sectionLabel("ar", s)}`);
    return words.every((w) => hay.includes(w));
  });
}

function seenList(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Short FNV-1a tag of the lower-case e-mail, so no address is kept in the browser (PR 71 review). */
export function tourTag(email: string): string {
  let h = 0x811c9dc5;
  for (const ch of email.trim().toLowerCase()) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function tourSeen(raw: string | null, email: string): boolean {
  return seenList(raw).includes(tourTag(email));
}

/** shortcut: keeps the last 20 staff tags (not e-mails) on one browser, enough for a shared desk. */
export function tourMarkSeen(raw: string | null, email: string): string {
  const list = seenList(raw);
  const e = tourTag(email);
  return JSON.stringify(list.includes(e) ? list : [...list, e].slice(-20));
}
