// O19-L09: CSV for the leads export. Same fields as the staff list (STAFF_LIST_FIELDS).
// Formula guard: a cell that starts with = + - @ (also after leading spaces or quotes),
// or with a tab, CR or newline, gets a leading apostrophe,
// so a spreadsheet never runs it. Then standard CSV quoting (RFC 4180).
// The UTF-8 BOM makes Excel read Arabic correctly.
import { STAFF_LIST_FIELDS } from "./leads";

// Also after leading spaces, quotes or invisible characters, which some spreadsheets skip
// (review r1 point 2; O19-L09b). Invisible: soft hyphen, U+180E, zero-width and direction
// marks U+200B-200F, U+202A-202E, Arabic letter mark U+061C, U+2060-2064,
// isolates and other format marks U+2066-206F, BOM U+FEFF. Look-alike starts: full-width
// = + - @ (U+FF1D, U+FF0B, U+FF0D, U+FF20) and the minus sign U+2212.
// Only the START is checked, so Arabic text and numbers inside text stay untouched.
const FORMULA_START = /^[\s"'\u00AD\u180E\u200B-\u200F\u202A-\u202E\u061C\u2060-\u2064\u2066-\u206F\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20\u2212]|^[\t\r\n]/;

export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// A cut list is signalled by the X-Export-Truncated header and on screen, never by a
// fake data row (review r1 point 4).
export function leadsToCsv(leads: Record<string, unknown>[]): string {
  const lines = [STAFF_LIST_FIELDS.join(",")];
  for (const lead of leads) lines.push(STAFF_LIST_FIELDS.map((f) => csvCell(lead[f])).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
