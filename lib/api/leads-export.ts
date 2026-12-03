// O19-L09: CSV for the leads export. Same fields as the staff list (STAFF_LIST_FIELDS).
// Formula guard: a cell that starts with = + - @ (also after leading spaces or quotes),
// or with a tab, CR or newline, gets a leading apostrophe,
// so a spreadsheet never runs it. Then standard CSV quoting (RFC 4180).
// The UTF-8 BOM makes Excel read Arabic correctly.
import { STAFF_LIST_FIELDS } from "./leads";

// Also after leading spaces or quotes, which some spreadsheets skip (review r1 point 2).
const FORMULA_START = /^[\s"']*[=+\-@]|^[\t\r\n]/;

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
