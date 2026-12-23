// Link rule for editable page text. No imports, safe anywhere.
/** https on usamif.com or a subdomain of it. */
export function isUsamHttps(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && (u.hostname === "usamif.com" || u.hostname.endsWith(".usamif.com"));
  } catch {
    return false;
  }
}

