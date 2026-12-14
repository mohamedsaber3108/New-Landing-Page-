// TODO notes ("what the owner must supply") are for review, not for visitors.
// They show only under `npm run dev` (NODE_ENV=development). In every other
// mode (production build, `npm start`, tests) they render nothing. Shared by
// the docs build (scripts/build-docs.mjs) and the pages, so the search index,
// "Copy page" Markdown and the rendered page agree.

/** True only in the dev server. Read on the server; clients get the result as props. */
export function showTodos() {
  return typeof process !== "undefined" && process.env?.NODE_ENV === "development";
}

/** @param {any} n */
const isTodo = (n) => n && n.t === "todo";

/**
 * Remove TODO nodes, then drop headings whose section became empty.
 * A section is a heading plus everything up to the next heading of the same or a higher level.
 * @param {any[]} nodes
 * @returns {any[]}
 */
export function withoutTodos(nodes) {
  /** @param {any} n */
  const clean = (n) => {
    if (n.t === "callout" || n.t === "quote" || n.t === "step" || n.t === "tab") {
      const c = withoutTodos(n.c);
      return c.length ? { ...n, c } : null;
    }
    if (n.t === "steps" || n.t === "tabs") {
      const items = n.items.map(clean).filter(Boolean);
      return items.length ? { ...n, items } : null;
    }
    return isTodo(n) ? null : n;
  };
  const flat = nodes.map(clean).filter(Boolean);
  // Drop a heading when nothing (other than deeper, also-empty headings) follows it before the next heading of its level or higher.
  const level = (n) => (n.t === "h2" ? 2 : n.t === "h3" ? 3 : 0);
  const keep = flat.map(() => true);
  for (let i = flat.length - 1; i >= 0; i--) {
    const lv = level(flat[i]);
    if (!lv) continue;
    let hasContent = false;
    for (let j = i + 1; j < flat.length; j++) {
      const lj = level(flat[j]);
      if (lj && lj <= lv) break;
      if (keep[j] && !lj) { hasContent = true; break; }
      if (keep[j] && lj) { hasContent = true; break; }
    }
    keep[i] = hasContent;
  }
  return flat.filter((_, i) => keep[i]);
}

/** The body a visitor sees: as written in dev, without TODOs everywhere else. @param {any[]} nodes */
export function visibleBody(nodes, show = showTodos()) {
  return show ? nodes : withoutTodos(nodes);
}
