/**
 * Published FAQ text per language, only where it differs from the built-in text.
 * The store module is loaded lazily: it pulls in the Workers runtime ("cloudflare:"),
 * which a plain Node server (the CI axe job) cannot load. A static import made every
 * info page answer 500 there. Any load or read problem keeps the built-in text.
 */
export async function publishedFaqOverride() {
  // Vinext's plain Node test server cannot load the Workers-only DB module.
  // Keep built-in FAQ there. The deployed Worker can still read published text.
  if (typeof process !== "undefined" && process.versions?.node) return undefined;
  try {
    const { builtInFaq, publicFaq } = await import("@/lib/content/faq");
    const out: { en?: { title: string; body: string }[]; ar?: { title: string; body: string }[] } = {};
    for (const l of ["en", "ar"] as const) {
      const items = await publicFaq(l);
      if (JSON.stringify(items) !== JSON.stringify(builtInFaq(l))) out[l] = items;
    }
    return Object.keys(out).length ? out : undefined;
  } catch {
    return undefined;
  }
}
