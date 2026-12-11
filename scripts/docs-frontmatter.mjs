// Front matter of a docs page: a block between two "---" lines at the top,
// one "key: value" per line. No dependencies, so the build check can run it
// before anything else is installed.

export const REQUIRED = ["title", "summary"];
// "parent" (optional, additive): another page in the same section; the sidebar draws this page under it with a tree line.
export const KNOWN = ["title", "summary", "icon", "order", "section", "parent", "updated"];

/**
 * @param {string} source
 * @returns {{ data: Record<string, string>, body: string }}
 */
export function splitFrontMatter(source) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) return { data: {}, body: text };
  const end = text.indexOf("\n---", 4);
  if (end < 0) return { data: {}, body: text };
  const data = {};
  for (const line of text.slice(4, end).split("\n")) {
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    data[m[1]] = v;
  }
  const after = text.slice(end + 4);
  return { data, body: after.startsWith("\n") ? after.slice(1) : after };
}

/**
 * Problems with one page's front matter, as plain sentences. Empty list = valid.
 * @param {Record<string, string>} data
 */
export function frontMatterProblems(data) {
  const problems = [];
  for (const k of REQUIRED) if (!data[k] || !data[k].trim()) problems.push(`missing ${k}`);
  if (data.order !== undefined && !/^\d+$/.test(data.order)) problems.push("order must be a whole number");
  if (data.updated !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(data.updated)) problems.push("updated must be YYYY-MM-DD");
  for (const k of Object.keys(data)) if (!KNOWN.includes(k)) problems.push(`unknown key ${k}`);
  return problems;
}
