// LM-NF-10: the waitlist form renders in English and Arabic (no English left in
// Arabic), reuses the lazy SuccessMark, and is not placed on any page.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WaitlistForm } from "@/components/waitlist-form";
import { ENQUIRY_PRODUCTS } from "@/db/schema";
import { ATTRS, leftoverLatin } from "../e2e/arabic-rule.mjs";

const src = readFileSync("components/waitlist-form.tsx", "utf8");

function latinLeft(html: string): string[] {
  const body = html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<span lang="en">[^<]*<\/span>/g, "");
  const texts = [...body.matchAll(/>([^<>]+)</g)].map((m) => m[1]);
  const attrRe = new RegExp("\\s(?:" + ATTRS.join("|") + ")=\"([^\"]+)\"", "g");
  const attrs = [...body.matchAll(attrRe)].map((m) => m[1]);
  return [...texts, ...attrs].map((t) => t.trim()).filter((t) => t && leftoverLatin(t));
}

describe("WaitlistForm render (LM-NF-10)", () => {
  it("English: labelled email field with autocomplete, submit button, no name or message field", () => {
    const html = renderToStaticMarkup(createElement(WaitlistForm, { locale: "en", product: "kids" }));
    expect(html).toContain("Join the waitlist");
    expect(html).toContain("Kids is not open yet");
    // The email input sits inside its label (an implicit label).
    expect(html).toMatch(/<label>(?:(?!<\/label>)[\s\S])*Email(?:(?!<\/label>)[\s\S])*<input[^>]*name="email"/);
    expect(html).toMatch(/<input[^>]*type="email"/);
    expect(html).toMatch(/autoComplete="email"/i);
    expect(html).toContain('type="submit"');
    expect(html).not.toContain('name="name"');
    expect(html).not.toContain('name="message"');
  });

  it.each([...ENQUIRY_PRODUCTS])("Arabic (%s): Arabic text and no English left", (product) => {
    const html = renderToStaticMarkup(createElement(WaitlistForm, { locale: "ar", product }));
    expect(html).toMatch(/[\u0600-\u06FF]/);
    expect(html).toContain("انضم إلى قائمة الانتظار");
    expect(latinLeft(html)).toEqual([]);
  });
});

describe("WaitlistForm wiring (LM-NF-10)", () => {
  it("success is role=status with the reference; errors are role=alert text", () => {
    expect(src).toContain('role="status"');
    expect(src).toContain("<bdi>{state.reference}</bdi>");
    expect(src).toContain('role="alert"');
  });
  it("loads SuccessMark lazily like the contact form", () => {
    expect(src).toMatch(/const SuccessMark = lazy(<[^>]*>>)?\(\(\) =>\s*import\("\.\/anim\/success-mark"\)/);
  });
  it("sends only email, product, locale and the acceptance block", () => {
    expect(src).toContain('kind: "waitlist"');
    expect(src).not.toContain("organization");
    // The request payload (from "const payload" to the end of its object) has no message or name field.
    const payload = src.slice(src.indexOf("const payload"), src.indexOf("setState({ kind: \"submitting\" })"));
    expect(payload.length).toBeGreaterThan(20);
    expect(payload).not.toMatch(/\bmessage\s*:/);
    expect(payload).not.toMatch(/\bname\s*:/);
  });
});
