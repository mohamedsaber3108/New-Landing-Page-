// LM-AI-02: the written AI rules exist, the PR template points at them, and the site
// still has no AI model or model API. Reuses the wording checks idea of test/ask-usam-honest-copy.test.ts.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const doc = read("docs/ai-rules.md");

// Substrings that mean a model SDK or a model API. Matched on lower-case source.
// Not listed on purpose: "chatgpt" (app/chatgpt-auth.ts is a sign-in header reader, not a model)
// and "oai-" (the platform's identity headers).
const MODEL_MARKERS = [
  "openai", "anthropic", "@ai-sdk", "generativelanguage", "@google/generative-ai", "vertexai",
  "bedrock", "api.mistral", "@mistralai", "api.cohere", "cohere-ai", "api.groq", "groq-sdk",
  "openrouter", "huggingface", "api.together", "langchain", "ollama", "replicate.com", "@cf/",
];
// Package names (exact or by prefix) that must not be in package.json.
const PACKAGE_PREFIXES = [
  "openai", "@anthropic-ai/", "@ai-sdk/", "@google/generative-ai", "@google-cloud/vertexai",
  "@aws-sdk/client-bedrock", "cohere-ai", "@mistralai/", "groq-sdk", "ollama", "langchain",
  "@langchain/", "@huggingface/", "replicate", "@cloudflare/ai",
];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${name}`;
    if (name === "node_modules" || name.startsWith(".")) continue;
    if (statSync(join(ROOT, rel)).isDirectory()) out.push(...sourceFiles(rel));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(name)) out.push(rel);
  }
  return out;
}

describe("AI rules doc (LM-AI-02)", () => {
  it("exists and has one heading per rule (a) to (g)", () => {
    for (const letter of ["a", "b", "c", "d", "e", "f", "g"]) {
      expect(doc, letter).toMatch(new RegExp(`^## \\(${letter}\\) \\S`, "m"));
    }
  });

  it("names the places where the guide and the /ai-use text live, and they exist", () => {
    for (const p of ["components/research-landing.tsx", "lib/guide-intent.ts", "lib/search-synonyms.ts", "components/explore-search.tsx", "lib/legal/policies.ts"]) {
      expect(doc, p).toContain(p);
      expect(existsSync(join(ROOT, p)), p).toBe(true);
    }
    expect(doc).toContain("docs/consent-purposes.md");
    expect(existsSync(join(ROOT, "docs/consent-purposes.md"))).toBe(true);
  });

  it("gives the user-facing lines in Arabic and marks owner decisions", () => {
    expect(doc).toMatch(/[\u0600-\u06FF]{3,}/);
    expect(doc).toContain("هذا ليس محادثة ذكاء اصطناعي حية");
    expect(doc).toContain("تم إنشاؤه بالذكاء الاصطناعي");
    expect(doc).toContain("OWNER DECISION");
  });

  it("is linked from the PR template, with the LM-AI-02 section and 3 to 5 boxes", () => {
    const tpl = read(".github/pull_request_template.md");
    expect(tpl).toContain("docs/ai-rules.md");
    const section = tpl.slice(tpl.indexOf("(LM-AI-02)"));
    const boxes = section.split("\n").filter((l) => l.startsWith("- [ ]"));
    expect(boxes.length).toBeGreaterThanOrEqual(3);
    expect(boxes.length).toBeLessThanOrEqual(5);
  });
});

describe("the site has no AI model today (LM-AI-02 rule a)", () => {
  it("scan finds source files (guards against an empty scan)", () => {
    expect(["app", "components", "lib"].flatMap(sourceFiles).length).toBeGreaterThan(20);
  });

  it("no source file under app/, components/ or lib/ names a model SDK or model API", () => {
    const hits: string[] = [];
    for (const f of ["app", "components", "lib"].flatMap(sourceFiles)) {
      // ".openai/hosting.json" is the hosting config file named in a setup error message, not a model.
      const text = read(f).toLowerCase().replaceAll(".openai/hosting.json", "");
      for (const m of MODEL_MARKERS) if (text.includes(m)) hits.push(`${f}: ${m}`);
    }
    expect(hits).toEqual([]);
  });

  it("package.json lists no AI SDK", () => {
    const pkg = JSON.parse(read("package.json"));
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies });
    const bad = names.filter((n) => n === "ai" || PACKAGE_PREFIXES.some((p) => n === p || n.startsWith(p)));
    expect(bad).toEqual([]);
  });

  it("the guide drawer still says it is not a live AI conversation, in EN and AR", () => {
    const s = read("components/research-landing.tsx");
    const drawer = s.slice(s.indexOf("export function GuideConnector"));
    expect(drawer).toContain("not a live AI conversation");
    expect(drawer).toContain("ليس محادثة ذكاء اصطناعي حية");
  });

  it("the /ai-use page text still says the guide is a local matcher, in EN and AR", () => {
    const policies = read("lib/legal/policies.ts");
    expect(policies).toContain("is a local goal matcher");
    expect(policies).toContain("أهداف محلي");
  });
});
