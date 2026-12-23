// P6.2 / P6.4: the announcement bar (window, switch, link rules), the maintenance message and the contact switch.
import { describe, expect, it } from "vitest";
import { buildNotices } from "@/lib/content/notices";
import { patchProduct } from "@/lib/content/apply";
import { products } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";

const NOW = Date.UTC(2026, 11, 25, 12, 0); // 14:00 in Cairo
const ann = (extra: Record<string, string> = {}) => ({
  announcement: {
    en: { text: "New course", linkLabel: "Read", linkUrl: "https://usamif.com/news", startsAt: "", endsAt: "", ...extra },
    ar: { text: "دورة جديدة", linkLabel: "اقرأ", linkUrl: "https://usamif.com/news", startsAt: "", endsAt: "", ...extra },
  },
});

describe("site notices", () => {
  it("nothing published: no bar, form open, no maintenance", () => {
    const n = buildNotices({}, {}, NOW);
    expect(n.announcement).toBeNull();
    expect(n.maintenance).toBeNull();
    expect(n.contactForm.open).toBe(true);
  });
  it("a published announcement shows in both languages", () => {
    const n = buildNotices({}, ann(), NOW);
    expect(n.announcement?.ar.text).toBe("دورة جديدة");
    expect(n.announcement?.en.linkUrl).toBe("https://usamif.com/news");
  });
  it("the switch hides the bar", () => {
    expect(buildNotices({ announcement_banner: false }, ann(), NOW).announcement).toBeNull();
  });
  it("shows only inside its dates (Cairo time)", () => {
    expect(buildNotices({}, ann({ startsAt: "2026-12-25T15:00" }), NOW).announcement).toBeNull(); // starts at 15:00 Cairo, now 14:00
    expect(buildNotices({}, ann({ startsAt: "2026-12-25T13:00" }), NOW).announcement).not.toBeNull();
    expect(buildNotices({}, ann({ endsAt: "2026-12-25T13:30" }), NOW).announcement).toBeNull(); // ended
    expect(buildNotices({}, ann({ endsAt: "2026-12-25T14:30" }), NOW).announcement).not.toBeNull();
  });
  it("a bad link is dropped, the text stays", () => {
    const n = buildNotices({}, ann({ linkUrl: "https://evil.example" }), NOW);
    expect(n.announcement?.en.text).toBe("New course");
    expect(n.announcement?.en.linkUrl).toBe("");
  });
  it("maintenance shows its published message, else the built-in one, only when the switch is on", () => {
    expect(buildNotices({ maintenance: false }, {}, NOW).maintenance).toBeNull();
    expect(buildNotices({ maintenance: true }, {}, NOW).maintenance?.en).toMatch(/updated/);
    expect(buildNotices({ maintenance: true }, { maintenance: { en: { message: "Back at 3" }, ar: { message: "نعود 3" } } }, NOW).maintenance?.ar).toBe("نعود 3");
  });
  it("contact form off shows its message", () => {
    const n = buildNotices({ contact_form: false }, { contact_off: { en: { message: "Closed today" }, ar: { message: "مغلق اليوم" } } }, NOW);
    expect(n.contactForm.open).toBe(false);
    expect(n.contactForm.message.en).toBe("Closed today");
  });
});

describe("published product text on the public page", () => {
  const edu = products.find((p) => p.id === "education")!;
  it("replaces description, tags and links; ignores a link outside usamif.com", () => {
    const o = { products: { education: {
      en: { description: "New text", tags: "One\nTwo", siteUrl: "https://learn.usamif.com", pricingUrl: "https://learn.usamif.com/pricing" },
      ar: { description: "نص جديد", tags: "الأول\nالثاني", siteUrl: "https://learn.usamif.com", pricingUrl: "https://learn.usamif.com/pricing" },
    } } };
    const p = patchProduct(edu, o);
    expect(p.description).toBe("New text");
    expect(p.arabicFeatures).toEqual(["الأول", "الثاني"]);
    expect(p.domain).toBe("https://learn.usamif.com");
    expect(p.pricingUrl).toBe("https://learn.usamif.com/pricing");
    const bad = patchProduct(edu, { products: { education: { en: { siteUrl: "https://example.org" } } } });
    expect(bad.domain).toBe(edu.domain);
    expect(patchProduct(edu, undefined)).toBe(edu);
  });
  it("the hand-off link uses the published site link, with the from and lang marks", () => {
    const u = new URL(handoffUrl("education", { lang: "ar", domain: "https://learn.usamif.com" }));
    expect(u.hostname).toBe("learn.usamif.com");
    expect(u.searchParams.get("from")).toBe("usam");
    expect(new URL(handoffUrl("education", { lang: "en", domain: "https://example.org" })).hostname).toBe(new URL(edu.domain).hostname);
  });
});
