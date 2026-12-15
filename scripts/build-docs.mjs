// Docs content build (D2).
//
//   node scripts/build-docs.mjs          parse content/docs, write the generated files
//   node scripts/build-docs.mjs --check  validate only; fail if a page has no title or
//                                        summary, or if the generated files are out of date
//
// Sources: content/docs/<lang>/_meta.json (section order, titles, icons) and
// content/docs/<lang>/<section>/<page>.mdx (front matter + body).
// Outputs (committed, so the production build needs no Markdown or Shiki):
//   lib/docs/generated/docs.json       page trees for both languages
//   public/docs-search/<lang>.json     MiniSearch index, loaded by the search box
//
// `npm run build` runs the --check mode first (package.json "prebuild").

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { frontMatterProblems, splitFrontMatter } from "./docs-frontmatter.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const CONTENT = join(ROOT, "content/docs");
const OUT = join(ROOT, "lib/docs/generated/docs.json");
const SEARCH_DIR = join(ROOT, "public/docs-search");
const LANGS = ["en", "ar"];
const ICONS = ["rocket", "book", "briefcase", "blocks", "baby", "languages", "bot", "card", "shield", "building", "life-buoy", "compass", "users"];
export const EDIT_BASE = "https://github.com/mohamedsaber3108/New-Landing-Page-/edit/main/";

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/**
 * The official contact details, read from lib/site-contact.ts (the single source; never retyped).
 * test/docs-content.test.ts checks this matches SITE_CONTACT.
 */
export function siteContact() {
  const src = readFileSync(join(ROOT, "lib/site-contact.ts"), "utf8");
  const pick = (re) => { const m = re.exec(src); if (!m) throw new Error("lib/site-contact.ts: could not read " + re); return m[1]; };
  return { email: pick(/email:\s*"([^"]+)"/), address: { en: pick(/\ben:\s*"([^"]+)"/), ar: pick(/\bar:\s*"([^"]+)"/) } };
}

/** Every source file, in a fixed order, and a hash over names and bytes. */
export function readSources() {
  const files = walk(CONTENT).filter((f) => f.endsWith(".mdx") || f.endsWith("_meta.json"));
  const hash = createHash("sha256");
  for (const f of files) hash.update(relative(ROOT, f)).update("\0").update(readFileSync(f)).update("\0");
  hash.update(readFileSync(join(ROOT, "scripts/build-docs.mjs"))).update(readFileSync(join(ROOT, "lib/site-contact.ts"))).update(readFileSync(join(ROOT, "scripts/docs-parse.mjs"))).update(readFileSync(join(ROOT, "lib/docs/normalize.mjs"))).update(readFileSync(join(ROOT, "lib/docs/todos.mjs")));
  return { files, hash: hash.digest("hex").slice(0, 16) };
}

/** Structure and front matter checks. Returns a list of problems; empty = valid. */
export function validate(files) {
  const problems = [];
  const slugs = {};
  const parents = [];
  for (const lang of LANGS) {
    const metaPath = join(CONTENT, lang, "_meta.json");
    if (!existsSync(metaPath)) { problems.push(`${relative(ROOT, metaPath)}: missing`); continue; }
    let meta;
    try { meta = JSON.parse(readFileSync(metaPath, "utf8")); } catch (e) { problems.push(`${relative(ROOT, metaPath)}: ${e.message}`); continue; }
    const ids = new Set((meta.sections ?? []).map((s) => s.id));
    for (const s of meta.sections ?? []) {
      if (!s.id || !s.title) problems.push(`${relative(ROOT, metaPath)}: every section needs id and title`);
      if (s.icon && !ICONS.includes(s.icon)) problems.push(`${relative(ROOT, metaPath)}: unknown icon ${s.icon}`);
    }
    slugs[lang] = new Set();
    for (const f of files.filter((x) => x.startsWith(join(CONTENT, lang) + "/") && x.endsWith(".mdx"))) {
      const rel = relative(join(CONTENT, lang), f).replace(/\.mdx$/, "");
      const [section, ...rest] = rel.split("/");
      const name = relative(ROOT, f);
      if (rest.length !== 1) problems.push(`${name}: pages live at <lang>/<section>/<page>.mdx`);
      if (!ids.has(section)) problems.push(`${name}: section ${section} is not in _meta.json`);
      const { data } = splitFrontMatter(readFileSync(f, "utf8"));
      for (const p of frontMatterProblems(data)) problems.push(`${name}: ${p}`);
      if (data.section && data.section !== section) problems.push(`${name}: front matter section ${data.section} does not match the folder ${section}`);
      if (data.icon && !ICONS.includes(data.icon)) problems.push(`${name}: unknown icon ${data.icon}`);
      slugs[lang].add(rel);
      if (data.parent) parents.push({ name, section, parent: data.parent, lang });
    }
  }
  for (const p of parents) {
    if (!slugs[p.lang]?.has(p.parent)) problems.push(`${p.name}: parent ${p.parent} does not exist`);
    else if (!p.parent.startsWith(p.section + "/")) problems.push(`${p.name}: parent must be in the same section`);
  }
  // The language switch keeps the same page, so both languages need the same pages.
  if (slugs.en && slugs.ar) {
    for (const s of slugs.en) if (!slugs.ar.has(s)) problems.push(`content/docs/ar/${s}.mdx: missing (exists in English)`);
    for (const s of slugs.ar) if (!slugs.en.has(s)) problems.push(`content/docs/en/${s}.mdx: missing (exists in Arabic)`);
  }
  return problems;
}

async function build(files, hash) {
  const contact = siteContact();
  const [{ parseBody, headings, bodyText, toMarkdown }, { createHighlighter }, { default: MiniSearch }, norm, { withoutTodos }] = await Promise.all([
    import("./docs-parse.mjs"),
    import("shiki"),
    import("minisearch"),
    import("../lib/docs/normalize.mjs"),
    import("../lib/docs/todos.mjs"),
  ]);
  const langsUsed = new Set(["text"]);
  const highlighter = await createHighlighter({ themes: ["github-light", "github-dark"], langs: ["bash", "json", "ts", "tsx", "js", "html", "css", "md"] });
  const highlight = (code, lang) => {
    const l = highlighter.getLoadedLanguages().includes(lang) ? lang : "text";
    langsUsed.add(l);
    // Two themes in one block; CSS picks the one for the current theme (no inline script, CSP-safe).
    return highlighter.codeToHtml(code, { lang: l, themes: { light: "github-light", dark: "github-dark" }, defaultColor: false });
  };
  const out = { hash, langs: {} };
  for (const lang of LANGS) {
    const meta = JSON.parse(readFileSync(join(CONTENT, lang, "_meta.json"), "utf8"));
    const pages = [];
    for (const f of files.filter((x) => x.startsWith(join(CONTENT, lang) + "/") && x.endsWith(".mdx"))) {
      const rel = relative(join(CONTENT, lang), f).replace(/\.mdx$/, "");
      const [section] = rel.split("/");
      const { data, body } = splitFrontMatter(readFileSync(f, "utf8"));
      let tree;
      try { tree = parseBody(body, { highlight }); } catch (e) { throw new Error(`${relative(ROOT, f)}: ${e.message}`); }
      pages.push({
        slug: rel,
        section,
        title: data.title,
        summary: data.summary,
        icon: data.icon && ICONS.includes(data.icon) ? data.icon : "book",
        order: Number(data.order ?? 999),
        parent: data.parent ?? null,
        updated: data.updated ?? null,
        // Copy page and search use the visitor view: TODO notes and the sections they empty are left out.
        markdown: toMarkdown(withoutTodos(tree), { title: data.title, summary: data.summary, contact: { email: contact.email, address: contact.address[lang] } }),
        editUrl: EDIT_BASE + relative(ROOT, f),
        toc: headings(tree),
        body: tree,
        text: bodyText(withoutTodos(tree)),
        visibleHeadings: headings(withoutTodos(tree)).map((h) => h.text).join(" "),
      });
    }
    pages.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
    out.langs[lang] = { sections: meta.sections.map((s, i) => ({ id: s.id, title: s.title, icon: s.icon ?? "book", order: i + 1 })), pages: pages.map((p) => { const c = { ...p }; delete c.text; delete c.visibleHeadings; return c; }) };

    const index = new MiniSearch({
      fields: ["title", "headings", "text"],
      storeFields: ["title", "section", "text"],
      tokenize: norm.tokenize,
      processTerm: norm.processTerm,
      searchOptions: { boost: { title: 3, headings: 2 }, prefix: true, fuzzy: 0.15, processTerm: norm.processTerm, tokenize: norm.tokenize },
    });
    const sectionTitle = Object.fromEntries(meta.sections.map((s) => [s.id, s.title]));
    index.addAll(pages.map((p) => ({ id: p.slug, title: p.title, headings: p.visibleHeadings, text: p.text, section: sectionTitle[p.section] ?? p.section })));
    mkdirSync(SEARCH_DIR, { recursive: true });
    writeFileSync(join(SEARCH_DIR, `${lang}.json`), JSON.stringify({ hash, index: index.toJSON() }));
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  highlighter.dispose();
  return out;
}

async function main() {
  const check = process.argv.includes("--check");
  const { files, hash } = readSources();
  const problems = validate(files);
  if (problems.length) {
    console.error(`[docs] ${problems.length} problem(s):\n- ` + problems.join("\n- "));
    process.exit(1);
  }
  if (check) {
    const current = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")).hash : null;
    const searchOk = LANGS.every((l) => existsSync(join(SEARCH_DIR, `${l}.json`)) && JSON.parse(readFileSync(join(SEARCH_DIR, `${l}.json`), "utf8")).hash === hash);
    if (current !== hash || !searchOk) {
      console.error("[docs] generated files are out of date. Run: node scripts/build-docs.mjs");
      process.exit(1);
    }
    console.log(`[docs] ${files.length} source files OK (hash ${hash})`);
    return;
  }
  const out = await build(files, hash);
  console.log(`[docs] built ${LANGS.map((l) => `${out.langs[l].pages.length} ${l}`).join(", ")} pages (hash ${hash})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
