"use client";

import { formErrorText } from "./form-error";
import Link from "./nav-link";
import { siteCopy } from "@/lib/copy";
import { normalizeSearch, synonymsFor, termIn, wordsOf } from "@/lib/search-synonyms";
import { ExploreEmptyNext } from "./explore-empty-next";
import { lazy, Suspense, type ComponentType, useEffect, useRef, useState } from "react";

// Decorative only: if the chunk fails to load, show nothing rather than lose the state view.
const EmptyStateArt = lazy<ComponentType<{ size?: number }>>(() => import("./anim/empty-state-art").catch(() => ({ default: () => null })));

type Locale = "en" | "ar";

/** R20 (PR 83 lows): the server refuses longer queries; one letter matches almost everything in Arabic. */
export const SEARCH_MAX_CHARS = 100;
export const SEARCH_MIN_CHARS = 2;

type SearchResult = {
  id: string;
  type: "product" | "capability";
  productId: string;
  title: string;
  summary: string;
  destination: string;
};

/** A Docs article or a page of this site, found in the browser. */
export type Local = { id: string; group: "docs" | "page"; title: string; summary: string; href: string };

/** Pages of this site whose name or intro has the query, or a word that means the same. */
export function searchPages(query: string, locale: Locale): Local[] {
  const q = normalizeSearch(query);
  if (q.length < SEARCH_MIN_CHARS) return [];
  const terms = [q, ...synonymsFor(q)];
  return Object.entries(siteCopy[locale].routes)
    .filter(([slug]) => slug !== "explore")
    .map(([slug, r]) => ({ slug, r, head: `${r.label} ${r.title}` }))
    .map((x) => ({ ...x, score: terms.some((w) => termIn(w, wordsOf(x.head), x.head)) ? 2 : terms.some((w) => termIn(w, wordsOf(x.r.intro), x.r.intro)) ? 1 : 0 }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ slug, r }) => ({ id: `page:${slug}`, group: "page", title: r.title, summary: r.intro, href: `/${slug}` }));
}

/** Docs articles. The index and MiniSearch load on the first search only. Any problem returns nothing. */
export async function searchDocs(query: string, locale: Locale): Promise<Local[]> {
  try {
    const { loadIndex } = await import("@/lib/docs/search-index");
    const index = await loadIndex(locale);
    // Every word must match, so a search with no real answer still says so. No typo matching here.
    const hits = index.search(query, { combineWith: "AND", fuzzy: false }) as unknown as Array<{ id: string; title: string; text: string }>;
    return hits.slice(0, 5).map((h) => ({ id: `docs:${h.id}`, group: "docs", title: h.title, summary: h.text.slice(0, 120).replace(/\s+\S*$/, "…"), href: `/docs/${h.id}` }));
  } catch {
    return [];
  }
}

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; results: SearchResult[]; more: Local[]; query: string };

const t = {
  en: {
    label: "Search by goal, product, or skill",
    placeholder: "Try coding, jobs, talent, courses…",
    searching: "Searching…",
    empty: "No matches. Try a broader term.",
    error: "Search is unavailable right now. Please try again.",
    open: "Open",
    results: "Results",
    groups: { products: "Products", docs: "Answers in Docs", page: "Pages" },
    types: { product: "Product", capability: "Skill or service" },
    count: (n: number) => (n === 1 ? "1 result" : `${n} results`),
    tooShort: "Type at least 2 letters.",
  },
  ar: {
    label: "ابحث بالهدف أو المنتج أو المهارة",
    placeholder: "جرّب: برمجة، وظائف، مواهب، دورات…",
    searching: "جارٍ البحث…",
    empty: "لا توجد نتائج. جرّب كلمة أعمّ.",
    error: "البحث غير متاح الآن. حاول مرة أخرى.",
    open: "افتح",
    results: "النتائج",
    groups: { products: "المنتجات", docs: "إجابات في الوثائق", page: "الصفحات" },
    types: { product: "منتج", capability: "مهارة أو خدمة" },
    count: (n: number) => `عدد النتائج: ${n}`,
    tooShort: "اكتب حرفين على الأقل.",
  },
} as const;

/**
 * Progressive-enhancement search for /explore. Calls GET /api/v1/search with a
 * short debounce and renders loading / error / empty / results states. The page
 * remains usable if the request fails (honest error, not a blank screen).
 */
export function ExploreSearch({ locale, onGuide }: { locale: Locale; onGuide?: () => void }) {
  const L = t[locale];
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  // R20 (PR 83 low): only the newest request may set the results; an older,
  // slower answer is dropped (and its fetch aborted).
  const latest = useRef(0);
  const inflight = useRef<AbortController | null>(null);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    const q = query.trim();
    if (q.length < SEARCH_MIN_CHARS) return;
    debounce.current = setTimeout(async () => {
      const seq = ++latest.current;
      inflight.current?.abort();
      const ctrl = new AbortController();
      inflight.current = ctrl;
      setState({ kind: "loading" });
      try {
        const params = new URLSearchParams({ q, locale, limit: "12" });
        const docs = searchDocs(q, locale);
        const res = await fetch(`/api/v1/search?${params.toString()}`, { signal: ctrl.signal });
        const json = (await res.json().catch(() => null)) as
          | { data?: { results: SearchResult[] }; error?: { message: string } }
          | null;
        const more = [...(await docs), ...searchPages(q, locale)];
        if (seq !== latest.current) return;
        if (res.ok && json?.data) {
          setState({ kind: "ready", results: json.data.results, more, query: q });
        } else {
          setState({ kind: "error", message: formErrorText(locale, res.status, json?.error?.message, L.error) });
        }
      } catch {
        if (seq !== latest.current) return;
        setState({ kind: "error", message: L.error });
      }
    }, 250);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [query, locale, L.error]);

  return (
    <div className="explore-search">
      <label className="product-search">
        {L.label}
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            // Clearing or shortening the box resets to idle here (event handler), not in
            // the effect; a request still on its way is dropped.
            if (e.target.value.trim().length < SEARCH_MIN_CHARS) {
              latest.current += 1;
              inflight.current?.abort();
              setState({ kind: "idle" });
            }
          }}
          maxLength={SEARCH_MAX_CHARS}
          placeholder={L.placeholder}
          type="search"
          aria-label={L.label}
        />
      </label>

      {state.kind === "idle" && query.trim().length === 1 && (
        <p className="explore-status" role="status">{L.tooShort}</p>
      )}
      {state.kind === "loading" && (
        <p className="explore-status" role="status">{L.searching}</p>
      )}
      {state.kind === "error" && (
        <p className="explore-status explore-error" role="alert">{state.message}</p>
      )}
      {state.kind === "ready" && state.results.length + state.more.length === 0 && (
        <>
          <span className="state-art" aria-hidden="true">
            <Suspense fallback={null}><EmptyStateArt /></Suspense>
          </span>
          <p className="explore-status" role="status">{L.empty}</p>
          <ExploreEmptyNext locale={locale} onGuide={onGuide} />
        </>
      )}
      {state.kind === "ready" && state.results.length + state.more.length > 0 && (
        <section aria-label={L.results}>
          <p className="explore-status" role="status">{L.count(state.results.length + state.more.length)}</p>
          {state.results.length > 0 && <h2 className="explore-group">{L.groups.products}</h2>}
          {state.results.length > 0 && <div className="explore-results">
            {state.results.map((r) => (
              <article key={r.id} className="explore-result">
                <span className="explore-result-type">{L.types[r.type]}</span>
                <h3>{r.title}</h3>
                <p>{r.summary}</p>
                <a className="product-link compact" href={r.destination} target="_blank" rel="noreferrer">
                  {L.open}
                </a>
              </article>
            ))}
          </div>}
          {(["docs", "page"] as const).map((g) => {
            const items = state.more.filter((m) => m.group === g);
            return items.length > 0 && (
              <div key={g} className={`explore-more explore-more-${g}`}>
                <h2 className="explore-group">{L.groups[g]}</h2>
                <ul>{items.map((m) => <li key={m.id}><Link className="text-link" href={m.href}>{m.title}</Link><p>{m.summary}</p></li>)}</ul>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
