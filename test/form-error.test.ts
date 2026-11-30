import { describe, expect, it } from "vitest";
import { formErrorText } from "@/components/form-error";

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
  });
});
