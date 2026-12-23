import type { Lang, Values } from "./registry";

/** Letters-only fingerprint for the audit entry (the text itself is not logged). */
export async function fingerprint(values: Record<Lang, Values> | null): Promise<string | null> {
  if (!values) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(values)));
  const letters = "abcdefghijklmnop";
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => letters[b >> 4] + letters[b & 15]).join("");
}
