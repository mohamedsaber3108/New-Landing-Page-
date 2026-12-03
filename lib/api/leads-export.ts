// O19-L09: CSV for the leads export. Same fields as the staff list (STAFF_LIST_FIELDS).
// Formula guard: a cell that starts with = + - @ tab or CR gets a leading apostrophe,
// so a spreadsheet never runs it. Then standard CSV quoting (RFC 4180).
// The UTF-8 BOM makes Excel read Arabic correctly.
import { EXPORT_MAX_ROWS, STAFF_LIST_FIELDS } from "./leads";

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function leadsToCsv(leads: Record<string, unknown>[], truncated: boolean): string {
  const lines = [STAFF_LIST_FIELDS.join(",")];
  for (const lead of leads) lines.push(STAFF_LIST_FIELDS.map((f) => csvCell(lead[f])).join(","));
  if (truncated) lines.push(csvCell(`# Export stopped at the newest ${EXPORT_MAX_ROWS} rows. Narrow the filters to get the rest.`));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
