// Phase 7 pure rules: no model, no person data, no unsafe CSV cells.
import { describe, expect, it } from "vitest";
import { decodeAnswers, encodeAnswers, findPath } from "@/lib/goal/rules";
import { offerAdvice, offerSigns } from "@/lib/tools/offer-check";
import { priceMyWork } from "@/lib/tools/price";
import { calendarFile, finishDate } from "@/lib/tools/finish-date";
import { templateCsv } from "@/lib/tools/templates";

describe("phase 7 tools", () => {
  it("goal codes are reversible and reject words", () => {
    const a = { goal: "work", situation: "some", hours: "regular", deadline: "soon", language: "working", work: "job", forWhom: "me" } as const;
    expect(decodeAnswers(encodeAnswers(a))).toEqual(a);
    expect(decodeAnswers("work.<script>.regular").goal).toBe("work");
    expect(decodeAnswers("work.<script>.regular").situation).toBeUndefined();
  });
  it("goal rules keep children away from work paths", () => {
    expect(findPath({ goal:"child", situation:"new", hours:"light", deadline:"later", language:"basic", work:"job", forWhom:"child" }).steps.every((s) => s.product === "kids")).toBe(true);
    expect(findPath({ goal:"work", situation:"some", hours:"regular", deadline:"soon", language:"working", work:"both", forWhom:"me" }).plan).toBe("bundle");
  });
  it("offer signs are fixed and never call a result safe or scam", () => {
    expect(offerSigns({ money:true, address:true })).toHaveLength(2);
    expect(offerAdvice([])).toBe("low");
    expect(offerAdvice(offerSigns({ money:true, address:true, chat:true, pay:true }))).toBe("many");
  });
  it("price math handles zero hours and large values", () => {
    expect(priceMyWork({ monthly:1000, costs:200, daysOff:2, billableHours:0 }).hourlyFloor).toBe(0);
    expect(priceMyWork({ monthly:1000, costs:200, daysOff:2, billableHours:100 }).hourlyFloor).toBe(12);
    expect(priceMyWork({ monthly:1e9, costs:1e9, daysOff:0, billableHours:1e6 }).hourlyFloor).toBe(2000);
  });
  it("finish date and calendar output are stable", () => {
    expect(finishDate({ totalHours:40, weeklyHours:10, start:"2026-01-01" })).toMatchObject({ finish:"2026-01-29", weeks:4 });
    expect(finishDate({ totalHours:40, weeklyHours:0, start:"2026-01-01" }).finish).toBeNull();
    expect(calendarFile("My plan", { finish:"2026-01-29", weeks:4, weeklyHours:10 })).toContain("DTSTART;VALUE=DATE:20260129");
  });
  it("CSV starts with UTF-8 BOM and blocks formula cells", () => {
    expect(templateCsv("tracker").charCodeAt(0)).toBe(0xfeff);
    expect(templateCsv("tracker")).not.toContain("=SUM");
  });
});
