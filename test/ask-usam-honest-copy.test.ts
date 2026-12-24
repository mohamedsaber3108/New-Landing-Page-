// LM-AI-01: Ask USAM is a local word matcher. No EN or AR copy near it may say it gives AI answers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { en } from "@/lib/copy/en";
import { ar } from "@/lib/copy/ar";

const BANNED_EN = [/\bAI answers?\b/i, /\bAI (assistant|chatbot|replies|chat)\b/i, /\b(powered|driven) by AI\b/i, /\bask (our |the )?AI\b/i, /\bchat with (our )?AI\b/i];
const BANNED_AR = [/إجابات (ال)?ذكاء/, /ردود (ال)?ذكاء/, /مساعد (ال)?ذكاء/, /مدعوم بالذكاء/, /محادثة مع (ال)?ذكاء/];

const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
// A question that asks "is it live AI?" is allowed; a statement that claims it is not.
const statements = (v: unknown) => strings(v).filter((s) => !/[?؟]\s*$/.test(s.trim()));

const src = (p: string) => readFileSync(p, "utf8");
const drawer = (() => { const s = src("components/research-landing.tsx"); return s.slice(s.indexOf("export function GuideConnector")); })();

describe("Ask USAM wording (LM-AI-01)", () => {
  it("EN copy makes no AI-answer claim", () => {
    for (const s of statements(en)) for (const re of BANNED_EN) expect(s, String(re)).not.toMatch(re);
  });
  it("AR copy makes no AI-answer claim", () => {
    for (const s of statements(ar)) for (const re of BANNED_AR) expect(s, String(re)).not.toMatch(re);
  });
  it("the guide drawer and the empty state make no AI-answer claim", () => {
    for (const text of [drawer, src("components/explore-empty-next.tsx"), src("components/explore-search.tsx")]) {
      for (const re of [...BANNED_EN, ...BANNED_AR]) expect(text, String(re)).not.toMatch(re);
    }
  });
  it("the drawer says it matches words and is not live AI, in EN and AR", () => {
    expect(drawer).toContain("not a live AI conversation");
    expect(drawer).toContain("matches the words you type");
    expect(drawer).toContain("ليس محادثة ذكاء اصطناعي حية");
    expect(drawer).toContain("يطابق الكلمات التي تكتبها");
  });
  it("the FAQ still says the guide matches words with fixed rules", () => {
    expect(en.page.faq.some((f) => /matches your words to a product with fixed rules/.test(f.body))).toBe(true);
  });
});
