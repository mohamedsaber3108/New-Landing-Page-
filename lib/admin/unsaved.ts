// Unsaved-change guard (P4.4). Screens with a draft register while it differs from what was last saved.
// The browser asks before a reload or tab close, and in-app moves ask once. Drafts stay in memory.
const dirty = new Set<string>();

export const UNSAVED_QUESTION = {
  en: "You have changes that are not saved. Leave this screen and lose them?",
  ar: "عندك تغييرات لم تُحفظ. تريد مغادرة هذه الشاشة وفقدانها؟",
} as const;

export function setUnsaved(key: string, on: boolean): void {
  if (on) dirty.add(key); else dirty.delete(key);
}
export function hasUnsaved(): boolean {
  return dirty.size > 0;
}
/** True when it is fine to leave: nothing unsaved, or the person agreed. */
export function confirmLeave(locale: "en" | "ar", ask: (q: string) => boolean = (q) => window.confirm(q)): boolean {
  if (!hasUnsaved()) return true;
  if (!ask(UNSAVED_QUESTION[locale])) return false;
  dirty.clear();
  return true;
}
