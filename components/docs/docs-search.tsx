"use client";

// Docs search (D4). The index is built at build time (scripts/build-docs.mjs,
// MiniSearch) and fetched from /docs-search/<lang>.json the first time the box
// opens. Queries and indexed text both go through lib/docs/normalize.mjs, so
// Arabic matches with or without vowel marks and with any alef form.
// Base UI Dialog keeps focus inside and returns it when the box closes.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Search, X } from "lucide-react";
import type MiniSearch from "minisearch";
import type { SearchResult } from "minisearch";
import { processTerm, tokenize } from "@/lib/docs/normalize.mjs";
import type { DocsLabels } from "@/lib/docs/ui";

type Stored = SearchResult & { title: string; section: string; text: string };
const OPTIONS = {
  fields: ["title", "headings", "text"],
  storeFields: ["title", "section", "text"],
  tokenize,
  processTerm,
  searchOptions: { boost: { title: 3, headings: 2 }, prefix: true, fuzzy: 0.15, processTerm, tokenize },
};

const cache = new Map<string, Promise<MiniSearch>>();
function loadIndex(locale: string): Promise<MiniSearch> {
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

type Part = { text: string; hit: boolean };
/** A short piece of the page text around the first matching word, with matching words marked. */
export function snippet(text: string, query: string, radius = 9): Part[] {
  const terms = tokenize(query).map(processTerm).filter((x): x is string => !!x);
  const words = text.split(/(\s+)/);
  const isHit = (w: string) => { const n = processTerm(w.replace(/[^\p{L}\p{N}\u064B-\u065F\u0670\u0640]/gu, "")); return !!n && terms.some((q) => n.startsWith(q)); };
  const real = words.map((w, i) => ({ w, i })).filter((x) => x.w.trim());
  const first = real.findIndex((x) => isHit(x.w));
  const from = Math.max(0, (first < 0 ? 0 : first) - radius);
  const slice = real.slice(from, from + radius * 2 + 1);
  const parts: Part[] = [];
  if (from > 0) parts.push({ text: "… ", hit: false });
  slice.forEach((x, k) => parts.push({ text: x.w + (k < slice.length - 1 ? " " : ""), hit: isHit(x.w) }));
  if (from + slice.length < real.length) parts.push({ text: " …", hit: false });
  return parts;
}

export function DocsSearch({ open, onOpenChange, locale, theme, t }: { open: boolean; onOpenChange: (v: boolean) => void; locale: "en" | "ar"; theme: string; t: DocsLabels }) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [index, setIndex] = useState<MiniSearch | null>(null);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  // A link such as /docs?q=billing opens the box with that text (the site search action in the JSON-LD uses it).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && q.trim()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery(q.trim().slice(0, 200));
      onOpenChange(true);
    }
    // Once, on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open || index) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState("loading");
    loadIndex(locale).then((i) => { if (alive) { setIndex(i); setState("ready"); } }).catch(() => { if (alive) setState("error"); });
    return () => { alive = false; };
  }, [open, index, locale]);

  const results = useMemo(() => (index && query.trim() ? (index.search(query.trim()) as Stored[]).slice(0, 12) : []), [index, query]);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  // Results are real links; Enter follows the active one (a plain navigation, like the rest of the site).
  const go = (i: number) => list.current?.querySelector<HTMLAnchorElement>(`a[data-i="${i}"]`)?.click();
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && results.length) { e.preventDefault(); go(active); }
  };
  const q = query.trim();
  const listId = "docs-search-results";

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setQuery(""); setActive(0); } }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="docs-dialog-backdrop" />
        <Dialog.Popup className={`docs-dialog theme-${theme}`} dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
          <Dialog.Title className="sr-only">{t.search}</Dialog.Title>
          <div className="docs-search-input">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls={listId}
              aria-activedescendant={results[active] ? `docs-r-${active}` : undefined}
              aria-autocomplete="list"
              aria-label={t.searchPlaceholder}
              placeholder={t.searchPlaceholder}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActive(0); }}
              onKeyDown={onKey}
            />
            <Dialog.Close className="docs-round" aria-label={t.close}><X size={16} aria-hidden="true" /></Dialog.Close>
          </div>
          <div className="docs-search-body">
            {state === "error" ? <p className="docs-search-empty" role="status">{t.searchError}</p>
              : !q ? <p className="docs-search-empty">{state === "loading" ? t.searchLoading : t.searchHint}</p>
              : state !== "ready" ? <p className="docs-search-empty" role="status">{t.searchLoading}</p>
              : results.length === 0 ? <p className="docs-search-empty" role="status">{t.noResults(q)}</p>
              : (
                <>
                  <p className="sr-only" role="status">{t.results(results.length)}</p>
                  <div id={listId} role="listbox" ref={list} className="docs-results" aria-label={t.search}>
                    {results.map((r, i) => (
                      // Each option is the link itself (an <a> may take the option role), so nothing interactive is nested.
                      <a key={r.id} href={`/docs/${r.id}`} id={`docs-r-${i}`} data-i={i} role="option" tabIndex={-1} aria-selected={i === active} className={i === active ? "docs-result is-active" : "docs-result"} onMouseMove={() => setActive(i)}>
                        <span className="docs-result-title">{r.title}</span>
                        <span className="docs-result-section">{r.section}</span>
                        <span className="docs-result-snippet">{snippet(r.text, q).map((p, k) => (p.hit ? <mark key={k}>{p.text}</mark> : <span key={k}>{p.text}</span>))}</span>
                      </a>
                    ))}
                  </div>
                </>
              )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
