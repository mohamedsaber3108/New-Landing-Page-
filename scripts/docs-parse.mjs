// Docs page body (MDX) to a small JSON tree the site renders with its own React
// components. Runs at build time only (scripts/build-docs.mjs): the production
// runtime has no file system, so no MDX is compiled or read on a request.
//
// Supported: Markdown (headings, paragraphs, lists, links, bold, italic, inline
// code, block quotes, fenced code) and these components, each tag on its own line:
//   <Callout type="note|tip|warning"> ... </Callout>
//   <Steps> <Step title="..."> ... </Step> </Steps>
//   <Tabs> <Tab label="..."> ... </Tab> </Tabs>
//   <CardGrid> <Card title="..." href="..." icon="...">One line.</Card> </CardGrid>
//   <Video src="..." poster="..." caption="..." />
//   <Image src="..." alt="..." caption="..." width="..." height="..." />
//   <Todo>What the owner must supply.</Todo>
//   <SupportEmail /> and <SupportAddress />: the official contact details from lib/site-contact.ts
// Fenced code is the CodeBlock (highlighted with Shiki at build time).
// Anything else that looks like a tag is an error, so a typo never ships silently.

import { Lexer } from "marked";

const BLOCK_TAGS = ["Callout", "Steps", "Step", "Tabs", "Tab", "CardGrid"];
const SELF_TAGS = ["Video", "Image", "SupportEmail", "SupportAddress"];
const LINE_TAGS = ["Card", "Todo"];
const CALLOUTS = ["note", "tip", "warning"];

/** @param {string} s */
function attrs(s) {
  const out = {};
  for (const m of s.matchAll(/([A-Za-z]+)="([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

/** Heading id: letters and digits of any script, joined by "-". @param {string} text */
export function slugify(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "section";
}

/** @param {any[]} tokens */
function inline(tokens) {
  const out = [];
  for (const t of tokens ?? []) {
    if (t.type === "text" || t.type === "escape") {
      if (t.tokens && t.tokens.length && t.tokens.some((x) => x.type !== "text")) out.push(...inline(t.tokens));
      else out.push({ t: "text", v: decode(t.text) });
    } else if (t.type === "strong") out.push({ t: "strong", c: inline(t.tokens) });
    else if (t.type === "em") out.push({ t: "em", c: inline(t.tokens) });
    else if (t.type === "codespan") out.push({ t: "code", v: decode(t.text) });
    else if (t.type === "link") out.push({ t: "link", href: t.href, c: inline(t.tokens) });
    else if (t.type === "br") out.push({ t: "text", v: "\n" });
    else if (t.type === "html") throw new Error(`HTML is not allowed in docs text: ${t.raw.trim()}`);
    else throw new Error(`Unsupported inline Markdown: ${t.type}`);
  }
  return out;
}

/** @param {string} s */
function decode(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** Plain text of an inline list (search index and TOC). @param {any[]} c */
export function plain(c) {
  return c.map((n) => (n.t === "text" || n.t === "code" ? n.v : plain(n.c))).join("");
}

/**
 * @param {string} md
 * @param {{ highlight: (code: string, lang: string) => string, ids: Set<string> }} ctx
 */
function markdown(md, ctx) {
  const out = [];
  for (const t of new Lexer({ gfm: true }).lex(md)) {
    if (t.type === "space") continue;
    if (t.type === "heading") {
      if (t.depth < 2 || t.depth > 3) throw new Error(`Only ## and ### headings are allowed in a page body (found ${"#".repeat(t.depth)} ${t.text})`);
      const c = inline(t.tokens);
      let id = slugify(plain(c));
      for (let n = 2; ctx.ids.has(id); n++) id = `${slugify(plain(c))}-${n}`;
      ctx.ids.add(id);
      out.push({ t: t.depth === 2 ? "h2" : "h3", id, c });
    } else if (t.type === "paragraph") out.push({ t: "p", c: inline(t.tokens) });
    else if (t.type === "list") out.push({ t: t.ordered ? "ol" : "ul", items: t.items.map((i) => inline(i.tokens.flatMap((x) => (x.type === "text" && x.tokens ? x.tokens : x.type === "paragraph" ? x.tokens : [x])))) });
    else if (t.type === "code") out.push({ t: "code", lang: t.lang || "text", code: t.text, html: ctx.highlight(t.text, t.lang || "text") });
    else if (t.type === "blockquote") out.push({ t: "quote", c: markdown(t.text, ctx) });
    else if (t.type === "html") throw new Error(`Unknown component or HTML: ${t.raw.trim().split("\n")[0]}`);
    else if (t.type === "hr") continue;
    else throw new Error(`Unsupported Markdown block: ${t.type}`);
  }
  return out;
}

/**
 * @param {string} body
 * @param {{ highlight: (code: string, lang: string) => string }} options
 */
export function parseBody(body, options) {
  const ctx = { highlight: options.highlight, ids: new Set() };
  return blocks(body.split("\n"), ctx);
}

/** @param {string[]} lines */
function blocks(lines, ctx) {
  const out = [];
  let buf = [];
  let fence = false;
  const flush = () => {
    if (buf.join("").trim()) out.push(...markdown(buf.join("\n"), ctx));
    buf = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (/^(```|~~~)/.test(trimmed)) fence = !fence;
    if (fence || /^(```|~~~)/.test(trimmed)) { buf.push(line); continue; }
    const open = /^<([A-Z][A-Za-z]*)\b([^>]*?)(\/?)>(.*)$/.exec(trimmed);
    if (!open) { buf.push(line); continue; }
    const [, tag, rawAttrs, selfClose, rest] = open;
    flush();
    const a = attrs(rawAttrs);
    if (SELF_TAGS.includes(tag)) {
      if (!selfClose) throw new Error(`<${tag}> must close itself: <${tag} ... />`);
      if (tag === "SupportEmail" || tag === "SupportAddress") {
        out.push({ t: "contact", field: tag === "SupportEmail" ? "email" : "address" });
      } else if (tag === "Video") {
        if (!a.src || !a.poster) throw new Error("<Video> needs src and poster");
        out.push({ t: "video", src: a.src, poster: a.poster, caption: a.caption ?? "" });
      } else {
        if (!a.src || !a.alt) throw new Error("<Image> needs src and alt");
        out.push({ t: "image", src: a.src, alt: a.alt, caption: a.caption ?? "", width: Number(a.width) || null, height: Number(a.height) || null });
      }
      continue;
    }
    if (LINE_TAGS.includes(tag)) {
      const m = new RegExp(`^(.*)</${tag}>$`).exec(rest);
      if (!m) throw new Error(`<${tag}> must open and close on one line`);
      const text = inline(new Lexer().inlineTokens(m[1].trim()));
      if (tag === "Todo") out.push({ t: "todo", c: text });
      else out.push({ t: "card", title: a.title ?? "", href: a.href ?? "", icon: a.icon ?? "book", c: text });
      continue;
    }
    if (!BLOCK_TAGS.includes(tag)) throw new Error(`Unknown component <${tag}>`);
    if (rest.trim()) throw new Error(`Put the content of <${tag}> on the next line`);
    // Find the matching closing tag (same tag may nest only for Tabs/Steps children, which use other names).
    let depth = 1, j = i + 1;
    for (; j < lines.length; j++) {
      const s = lines[j].trim();
      if (new RegExp(`^<${tag}\\b[^/]*>$`).test(s)) depth++;
      if (s === `</${tag}>` && --depth === 0) break;
    }
    if (j >= lines.length) throw new Error(`<${tag}> is not closed`);
    const inner = blocks(lines.slice(i + 1, j), ctx);
    i = j;
    if (tag === "Callout") {
      if (!CALLOUTS.includes(a.type)) throw new Error(`<Callout type> must be one of ${CALLOUTS.join(", ")}`);
      out.push({ t: "callout", kind: a.type, c: inner });
    } else if (tag === "Steps") {
      if (!inner.every((b) => b.t === "step")) throw new Error("<Steps> may hold only <Step> items");
      out.push({ t: "steps", items: inner });
    } else if (tag === "Step") out.push({ t: "step", title: a.title ?? "", c: inner });
    else if (tag === "Tabs") {
      if (!inner.length || !inner.every((b) => b.t === "tab")) throw new Error("<Tabs> may hold only <Tab> items");
      out.push({ t: "tabs", items: inner });
    } else if (tag === "Tab") {
      if (!a.label) throw new Error("<Tab> needs a label");
      out.push({ t: "tab", label: a.label, c: inner });
    } else if (tag === "CardGrid") {
      if (!inner.every((b) => b.t === "card")) throw new Error("<CardGrid> may hold only <Card> items");
      out.push({ t: "cards", items: inner });
    }
  }
  if (fence) throw new Error("A code fence is not closed");
  flush();
  return out;
}

/** All headings, for the table of contents. */
export function headings(tree) {
  const out = [];
  const walk = (list) => {
    for (const b of list) {
      if (b.t === "h2" || b.t === "h3") out.push({ id: b.id, text: plain(b.c), level: b.t === "h2" ? 2 : 3 });
      if (b.t === "callout" || b.t === "quote" || b.t === "step" || b.t === "tab") walk(b.c);
      if (b.t === "steps" || b.t === "tabs") walk(b.items);
    }
  };
  walk(tree);
  return out;
}

/** Plain body text, for the search index. */
export function bodyText(tree) {
  const out = [];
  const walk = (list) => {
    for (const b of list) {
      if (["p", "h2", "h3", "todo"].includes(b.t)) out.push(plain(b.c));
      else if (b.t === "ul" || b.t === "ol") out.push(...b.items.map(plain));
      else if (b.t === "code") out.push(b.code);
      else if (b.t === "card") out.push(b.title, plain(b.c));
      else if (b.t === "step") { out.push(b.title); walk(b.c); }
      else if (b.t === "tab") { out.push(b.label); walk(b.c); }
      else if (b.t === "image" || b.t === "video") out.push(b.caption);
      if (b.t === "callout" || b.t === "quote") walk(b.c);
      if (b.t === "steps" || b.t === "tabs" || b.t === "cards") walk(b.items);
    }
  };
  walk(tree);
  return out.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** Inline nodes as Markdown. @param {any[]} c */
function mdInline(c) {
  return c.map((n) => (n.t === "text" ? n.v : n.t === "code" ? "`" + n.v + "`" : n.t === "strong" ? `**${mdInline(n.c)}**` : n.t === "em" ? `*${mdInline(n.c)}*` : `[${mdInline(n.c)}](${n.href})`)).join("");
}

/**
 * "Copy page": the page as plain Markdown. Components become plain Markdown
 * (callouts and TODO notes as quotes, cards and tabs as lists, steps as a
 * numbered list), so the copy reads well anywhere.
 * @param {any[]} tree @param {{ title: string, summary: string, contact: { email: string, address: string } }} page
 */
export function toMarkdown(tree, page) {
  const out = [`# ${page.title}`, "", page.summary, ""];
  const walk = (list, quote = "") => {
    const push = (...lines) => out.push(...lines.map((l) => (l ? quote + l : quote.trimEnd())));
    for (const b of list) {
      if (b.t === "h2") push(`## ${mdInline(b.c)}`, "");
      else if (b.t === "h3") push(`### ${mdInline(b.c)}`, "");
      else if (b.t === "p") push(mdInline(b.c), "");
      else if (b.t === "ul") push(...b.items.map((i) => `- ${mdInline(i)}`), "");
      else if (b.t === "ol") push(...b.items.map((i, k) => `${k + 1}. ${mdInline(i)}`), "");
      else if (b.t === "code") push("```" + (b.lang === "text" ? "" : b.lang), ...b.code.split("\n"), "```", "");
      else if (b.t === "quote") { walk(b.c, quote + "> "); push(""); }
      else if (b.t === "callout") { push(`**${b.kind[0].toUpperCase() + b.kind.slice(1)}:**`); walk(b.c, quote + "> "); push(""); }
      else if (b.t === "todo") push(`> TODO (owner to fill): ${mdInline(b.c)}`, "");
      else if (b.t === "cards") push(...b.items.map((i) => `- [${i.title}](${i.href}): ${mdInline(i.c)}`), "");
      else if (b.t === "steps") b.items.forEach((s, k) => { push(`${k + 1}. **${s.title}**`); walk(s.c, quote + "   "); });
      else if (b.t === "tabs") b.items.forEach((tab) => { push(`**${tab.label}**`, ""); walk(tab.c, quote); });
      else if (b.t === "image") push(`![${b.alt}](${b.src})`, b.caption ? `*${b.caption}*` : "", "");
      else if (b.t === "video") push(`[Video: ${b.caption || b.src}](${b.src})`, "");
      else if (b.t === "contact") push(page.contact[b.field], "");
    }
  };
  walk(tree);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}
