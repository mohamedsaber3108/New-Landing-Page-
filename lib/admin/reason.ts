// LM-ADM-13: the one reason rule, shared by the admin screens and the routes.
// Plain text, trimmed, 5 to 200 characters.
export const REASON_MIN = 5;
export const REASON_MAX = 200;

export function reasonOk(text: string): boolean {
  const n = text.trim().length;
  return n >= REASON_MIN && n <= REASON_MAX;
}
