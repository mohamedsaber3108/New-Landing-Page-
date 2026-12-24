// LM-NF-02: honest Explore search. A small local synonym list, no search service.
// Each group holds equal terms in English and Arabic. Every group must contain at
// least one term that appears in the real index (data/products.ts), in both
// languages: test/search-honest.test.ts checks this. Never add a term for a thing
// that does not exist on this site.
// Synonyms match whole words only (see termIn), and an Arabic leading "ال" or "لل" is ignored on both sides.
// shortcut: no stemming or typo fixing; upgrade if the index grows past ~200 entries.
// No group may stretch to a different thing: "python" is not here because no course teaches it, and the
// only coding entry is the Kids product (review PR 83).

export type SynonymGroup = { en: string[]; ar: string[] };

/** Fold case, Arabic letter forms, diacritics, tatweel and Arabic-Indic digits. */
export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, " ")
    .trim();
}

export const SYNONYM_GROUPS: SynonymGroup[] = [
  { en: ["programming", "coding", "code"], ar: ["برمجة", "كود"] },
  { en: ["course", "courses", "lesson", "lessons", "tutorial", "learn", "learning", "study"], ar: ["دورة", "دورات", "كورس", "درس", "تعلم", "دراسة"] },
  { en: ["job", "jobs", "employment", "vacancy", "vacancies", "hiring"], ar: ["وظيفة", "وظائف", "توظيف"] },
  { en: ["cv", "resume"], ar: ["سيرة ذاتية", "السيرة الذاتية"] },
  { en: ["interview", "interviews"], ar: ["مقابلة", "مقابلات"] },
  { en: ["freelance", "freelancer", "freelancers", "freelancing", "independent"], ar: ["فريلانس", "مستقل", "العمل الحر", "عمل حر", "للعمل الحر"] },
  { en: ["talent", "talents", "expert", "experts", "specialist", "specialists", "hire"], ar: ["مواهب", "موهبة", "خبير", "خبراء", "متخصص"] },
  { en: ["kid", "kids", "child", "children", "parent", "parents"], ar: ["طفل", "اطفال", "أطفال", "ولي امر", "اولياء الامور"] },
  { en: ["english", "language", "languages"], ar: ["انجليزي", "انجليزية", "إنجليزية", "لغة", "لغات"] },
  { en: ["speak", "speaking", "conversation"], ar: ["تحدث", "محادثة"] },
  { en: ["community", "communities", "network", "networking", "peers"], ar: ["مجتمع", "مجتمعات", "زملاء"] },
  { en: ["employer", "employers"], ar: ["صاحب عمل", "اصحاب عمل", "أصحاب العمل"] },
  { en: ["salary", "salaries", "wage", "wages"], ar: ["راتب", "رواتب", "مرتب"] },
  { en: ["certificate", "certificates", "certification", "diploma"], ar: ["شهادة", "شهادات"] },
  { en: ["project", "projects"], ar: ["مشروع", "مشروعات", "مشاريع"] },
  { en: ["practice", "exercise", "exercises"], ar: ["ممارسة", "تمارين", "تمرين"] },
  { en: ["simulation", "simulations", "simulator"], ar: ["محاكاة", "محاكي"] },
  { en: ["team", "teams"], ar: ["فريق", "فرق"] },
  { en: ["service", "services"], ar: ["خدمة", "خدمات"] },
  { en: ["mission", "missions", "game", "games", "quest"], ar: ["مهمة", "مهام", "لعبة", "العاب"] },
  { en: ["character", "characters"], ar: ["شخصية", "شخصيات"] },
];

const NORMALIZED_GROUPS: string[][] = SYNONYM_GROUPS.map((g) => [...new Set([...g.en, ...g.ar].map(normalizeSearch))]);

/** Drop a leading Arabic article ("ال", "لل") from a normalised word, when enough is left. */
function stripArticle(word: string): string {
  for (const a of ["لل", "ال"]) if (word.startsWith(a) && word.length - a.length >= 2) return word.slice(a.length);
  return word;
}

/** Normalised words of a text, each also without its Arabic article. */
export function wordsOf(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of normalizeSearch(text).split(/[^\p{L}\p{N}]+/u)) {
    if (!w) continue;
    out.add(w);
    out.add(stripArticle(w));
  }
  return out;
}

/** True when a normalised term (one or more words) appears as whole words in the text. */
export function termIn(term: string, words: Set<string>, text: string): boolean {
  const parts = term.split(" ");
  if (parts.length === 1) return words.has(term) || words.has(stripArticle(term));
  const padded = ` ${normalizeSearch(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return padded.includes(` ${term} `);
}

/**
 * Terms that mean the same as the query (normalised), without the query itself.
 * Matches the whole query or any of its words (an Arabic article is ignored), so "my cv"
 * and "الوظائف" expand too. Empty when nothing matches or the query is under 2 characters.
 */
export function synonymsFor(query: string): string[] {
  const q = normalizeSearch(query);
  if (q.length < 2) return [];
  const keys = new Set([q, ...wordsOf(q)]);
  const out = new Set<string>();
  for (const terms of NORMALIZED_GROUPS) {
    if (terms.some((t) => keys.has(t) || keys.has(stripArticle(t)))) for (const t of terms) out.add(t);
  }
  out.delete(q);
  return [...out];
}
