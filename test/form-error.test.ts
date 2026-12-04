import { describe, expect, it } from "vitest";
import { fieldErrorText, formErrorText } from "@/components/form-error";

describe("form error text (order 017 full Arabic)", () => {
  it("English keeps the server message", () => {
    expect(formErrorText("en", 400, "One or more fields are invalid.", "fallback")).toBe("One or more fields are invalid.");
    expect(formErrorText("en", 500, undefined, "fallback")).toBe("fallback");
  });
  it("Arabic never shows the English server message", () => {
    for (const status of [400, 413, 422, 429, 500, 503]) {
      const t = formErrorText("ar", status, "One or more fields are invalid.", "يرجى إكمال الحقول المطلوبة.");
      expect(t).not.toMatch(/[A-Za-z]/);
      expect(t).toMatch(/[\u0600-\u06FF]/);
    }
    expect(formErrorText("ar", 409, "A request with this Idempotency-Key is already being processed.", "x")).not.toMatch(/[A-Za-z]/);
  });
  it("409 adds the wait-and-retry hint, in English and Arabic", () => {
    const en = formErrorText("en", 409, "A request with this Idempotency-Key is already being processed.", "fallback");
    expect(en).toContain("A request with this Idempotency-Key is already being processed.");
    expect(en).toContain("already sent or is still being saved");
    expect(en).toContain("if you changed the text, send it again");
    expect(formErrorText("ar", 409, "x", "y")).toContain("ما زال قيد الحفظ");
    expect(formErrorText("en", 422, "One or more fields are invalid.", "f")).not.toContain("still being saved");
  });
  it("fieldErrorText: server text in English, Arabic sentence in Arabic, null when none", () => {
    const fe = { email: ["a valid email is required"], "structured.role": ["too long"] };
    expect(fieldErrorText("en", fe, "email")).toBe("a valid email is required");
    expect(fieldErrorText("en", fe, "role")).toBe("too long");
    expect(fieldErrorText("ar", fe, "email")).toMatch(/^[\u0600-\u06FF\s.]+$/);
    expect(fieldErrorText("en", fe, "name")).toBeNull();
    expect(fieldErrorText("en", undefined, "name")).toBeNull();
    expect(fieldErrorText("en", { name: [] }, "name")).toBeNull();
  });
});
