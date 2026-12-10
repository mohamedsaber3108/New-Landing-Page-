// Search text normalisation, shared by the build-time index (scripts/build-docs.mjs)
// and the search box in the browser (components/docs/docs-search.tsx), so a query
// and the indexed text always go through the same steps.
//
// Arabic: remove the short-vowel marks (harakat, U+064B to U+065F), the dagger
// alef (U+0670) and the tatweel stretch (U+0640); write every alef form
// (أ إ آ ٱ) as a plain alef (ا); alef maqsura (ى) as ya (ي); ta marbuta (ة) as
// ha (ه). Latin: lower case and drop accents.

const MARKS = /[\u064B-\u065F\u0670\u0640]/g;
const ALEF = /[\u0622\u0623\u0625\u0671]/g;

/** @param {string} text */
export function normalizeSearch(text) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(MARKS, "")
    .replace(ALEF, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .toLowerCase();
}

/** MiniSearch processTerm: normalise, drop one-letter Latin terms. @param {string} term */
export function processTerm(term) {
  const t = normalizeSearch(term);
  return t.length < 2 && /^[a-z0-9]$/.test(t) ? null : t;
}

/** MiniSearch tokenizer: split on anything that is not a letter or a digit, in any script. @param {string} text */
export function tokenize(text) {
  return text.split(/[^\p{L}\p{N}\u064B-\u065F\u0670\u0640]+/u).filter(Boolean);
}
