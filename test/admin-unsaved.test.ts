import { describe, expect, it } from "vitest";
import { confirmLeave, hasUnsaved, setUnsaved } from "@/lib/admin/unsaved";

describe("unsaved-change guard (P4.4)", () => {
  it("leaves at once when nothing is unsaved, without asking", () => {
    let asked = 0;
    expect(confirmLeave("en", () => { asked++; return false; })).toBe(true);
    expect(asked).toBe(0);
  });
  it("asks once in the staff language and stays when the answer is no", () => {
    setUnsaved("faq", true);
    const questions: string[] = [];
    expect(confirmLeave("ar", (q) => { questions.push(q); return false; })).toBe(false);
    expect(questions[0]).toMatch(/تغييرات/);
    expect(hasUnsaved()).toBe(true);
  });
  it("leaves and clears the flags when the answer is yes", () => {
    setUnsaved("faq", true);
    expect(confirmLeave("en", () => true)).toBe(true);
    expect(hasUnsaved()).toBe(false);
  });
  it("a screen that saves can clear its own flag", () => {
    setUnsaved("a", true);
    setUnsaved("a", false);
    expect(hasUnsaved()).toBe(false);
  });
});
