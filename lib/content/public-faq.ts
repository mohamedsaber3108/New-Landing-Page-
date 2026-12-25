/**
 * Published FAQ text per language, only where it differs from the built-in text.
 * The store module is loaded lazily: it pulls in the Workers runtime ("cloudflare:"),
 * which a plain Node server (the CI axe job) cannot load. A static import made every
 * info page answer 500 there. Any load or read problem keeps the built-in text.
 */
export async function publishedFaqOverride() {
  // The public FAQ keeps the built-in text until the Worker store path is stable.
  // Admin drafts and publishing remain available through their guarded API.
  return undefined;
}
