// One rule for "English left on an Arabic page" (order 017 full Arabic).
// Used by the unit guard (server HTML) and the browser test (client states).
// A string fails when, after the allowed names are removed, any Latin word of
// two or more letters is left. Mixed strings ("about Education") fail too.
// Allowed: the USAM brand and the USAM-XXXXXX reference sample, e-mail,
// domains, cookie names, the phone format sample, and a short list of real
// names (Google, ChatGPT, AWS, IP, EGP). Add a name here only when it is a
// proper name, never to hide copy that needs translating.
export const ALLOWED = [
  /USAM(-X+)?/g,
  /[\w.+-]+@[\w.-]+\.[a-z]{2,}/g,
  /\b(?:[\w-]+\.)+[a-z]{2,}\b/g,
  /\busam-(?:locale|region|theme|consent)\b/g,
  /\+20 1XX XXX XXXX/g,
  // Real names and codes kept in Latin script inside Arabic legal text.
  /\b(?:Google Workspace|Google|ChatGPT|AWS|IP|EGP)\b/g,
  // The four Communities rooms: product names, Latin in the Arabic Docs too.
  /\b(?:StudentZone|LaunchPad|FreelanceSpace|HR Connect)\b/g,
  /\ben أو ar\b/g, // cookie value "en or ar"
  /\bEsc\b/g, // the key name printed on the keyboard (intro Skip hint, PR #30)
];

export const ATTRS = ["aria-label", "aria-description", "aria-valuetext", "aria-placeholder", "alt", "title", "placeholder", "label"];

export function leftoverLatin(text) {
  let t = text;
  for (const re of ALLOWED) t = t.replace(re, " ");
  return /[A-Za-z]{2,}/.test(t);
}
