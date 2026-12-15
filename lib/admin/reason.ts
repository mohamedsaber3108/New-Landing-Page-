// LM-ADM-13: the one reason rule, shared by the admin screens and the routes.
// Plain text, trimmed, 5 to 200 characters.
export const REASON_MIN = 5;
export const REASON_MAX = 200;

/**
 * R20 (PR 70 low): control characters (new lines, tabs, escape codes and the
 * like) become a space, so a reason is one plain line in the audit log and the
 * length is judged on what is stored.
 */
export function cleanReason(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ").replace(/ {2,}/g, " ").trim();
}

export function reasonOk(text: string): boolean {
  const n = cleanReason(text).length;
  return n >= REASON_MIN && n <= REASON_MAX;
}
