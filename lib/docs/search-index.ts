// The Docs search index, shared by the Docs search box and the /explore search. Built at build time
// (scripts/build-docs.mjs) and fetched from /docs-search/<lang>.json only when someone searches.
import type MiniSearch from "minisearch";
import type { SearchResult } from "minisearch";
import { processTerm, tokenize } from "./normalize.mjs";

export type Stored = SearchResult & { title: string; section: string; text: string };
const OPTIONS = {
  fields: ["title", "headings", "text"],
  storeFields: ["title", "section", "text"],
  tokenize,
  processTerm,
  searchOptions: { boost: { title: 3, headings: 2 }, prefix: true, fuzzy: 0.15, processTerm, tokenize },
};

const cache = new Map<string, Promise<MiniSearch>>();
export function loadIndex(locale: string): Promise<MiniSearch> {
  let p = cache.get(locale);
  if (!p) {
    p = fetch(`/docs-search/${locale}.json`, { credentials: "same-origin" })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); })
      // MiniSearch loads only when search is first opened, so it is not in the page's first download.
      .then(async (raw) => { const { default: MS } = await import("minisearch"); return MS.loadJSON(JSON.stringify(JSON.parse(raw).index), OPTIONS); });
    p.catch(() => cache.delete(locale));
    cache.set(locale, p);
  }
  return p;
}
