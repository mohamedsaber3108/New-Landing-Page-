import { describe, expect, it } from "vitest";
import { fullTime, parseAdminDate, relativeTime } from "@/lib/admin/time";

const NOW = Date.parse("2026-12-22T12:00:00Z");

describe("admin dates", () => {
  it("English: relative text", () => {
    expect(relativeTime("2026-12-22T10:00:00Z", "en", NOW)).toBe("2 hours ago");
    expect(relativeTime("2026-12-20T12:00:00Z", "en", NOW)).toBe("2 days ago");
    expect(relativeTime("2026-12-22T11:59:40Z", "en", NOW)).toBe("now");
  });

  it("Arabic: relative text, Western digits only", () => {
    const t = relativeTime("2026-12-19T12:00:00Z", "ar", NOW);
    expect(t).toMatch(/[\u0600-\u06ff]/);
    expect(t).not.toMatch(/[\u0660-\u0669\u06f0-\u06f9]/);
    expect(relativeTime("2026-12-22T10:00:00Z", "ar", NOW)).toContain("ساعتين");
  });

  it("the tooltip is the full date in Cairo time", () => {
    // 10:00 UTC is 12:00 in Cairo in winter (UTC+2).
    expect(fullTime("2026-12-22T10:00:00Z", "en")).toContain("12:00");
    expect(fullTime("2026-12-22T10:00:00Z", "en")).toContain("Cairo time");
    expect(fullTime("2026-12-22T10:00:00Z", "ar")).toContain("بتوقيت القاهرة");
    expect(fullTime("2026-12-22T10:00:00Z", "ar")).not.toMatch(/[\u0660-\u0669]/);
  });

  it("reads D1 dates without a zone as UTC, and says nothing for a bad date", () => {
    expect(parseAdminDate("2026-12-22 10:00:00")?.toISOString()).toBe("2026-12-22T10:00:00.000Z");
    expect(parseAdminDate("not a date")).toBeNull();
    expect(relativeTime("not a date", "en", NOW)).toBe("");
    expect(parseAdminDate(null)).toBeNull();
  });
});
