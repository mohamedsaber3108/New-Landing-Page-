// Plain list of what changed between two catalogues, for the activity log, the history and the publish window.
import type { Catalogue } from "./schema";

const MONEY = new Set(["month", "year", "usd", "egp"]);
const show = (v: unknown, key: string): string => {
  if (v === undefined) return "none";
  if (typeof v === "number" && MONEY.has(key)) return (v / 100).toFixed(2);
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 60 ? `${s.slice(0, 57)}...` : s;
};

/** Every value by its path. Lists use the id of the item, so moving a row is not a list of false changes. */
function flat(v: unknown, path: string, out: Map<string, unknown>): Map<string, unknown> {
  if (Array.isArray(v) && v.every((x) => x && typeof x === "object")) {
    const ids = v.map((x, i) => String((x as { id?: string }).id ?? (x as { country?: string }).country ?? i));
    out.set(`${path}.order`, ids.join(" "));
    v.forEach((x, i) => flat(x, `${path}.${ids[i]}`, out));
  } else if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) flat(x, path ? `${path}.${k}` : k, out);
  else out.set(path, v);
  return out;
}

/** One line for each change, for example "education.pro.usd.month 6.99 -> 7.99". */
export function changes(before: Catalogue | null, after: Catalogue): string[] {
  if (!before) return ["first catalogue"];
  const a = flat(before, "", new Map());
  const b = flat(after, "", new Map());
  const lines: string[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    if (k.startsWith("usedOffers") || k.endsWith("siteCheck.key") || JSON.stringify(a.get(k)) === JSON.stringify(b.get(k))) continue;
    const key = k.split(".").at(-1)!;
    lines.push(`${k.replace(/^products\./, "").replace(/\.plans\.|\.features\./, ".").replace(".price.", ".")} ${show(a.get(k), key)} -> ${show(b.get(k), key)}`);
  }
  return lines;
}

/** The same, cut to a size that fits the log. */
export function summary(lines: string[], max = 1500): string {
  if (!lines.length) return "no change";
  let out = "";
  for (let i = 0; i < lines.length; i++) {
    if (out.length + lines[i].length > max) return `${out}; and ${lines.length - i} more`;
    out += (out ? "; " : "") + lines[i];
  }
  return out;
}
