// Phase 1 (landing upgrade): one registry, six products, shown in every list.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("cloudflare:workers", () => ({ env: {} }));
import { products, routes } from "@/data/products";
import { USAMSite } from "@/components/usam-site";
import { PRODUCT_PRICING } from "@/lib/marketing/prices";
import { packageCards } from "@/lib/packages";
import { HANDOFF_GOALS } from "@/lib/handoff";
import { ENQUIRY_PRODUCTS, GUIDE_INTENTS } from "@/db/schema";
import { CONTENT_KEYS } from "@/lib/content/registry";
import { publicProducts, searchPublic } from "@/lib/api/content";
import { resolveGuideIntent } from "@/lib/guide-intent";
import { prefersArabic } from "@/lib/locale";
import { siteCopy } from "@/lib/copy";

const page = (slug: string | null, locale: "en" | "ar", offerArabic = false) =>
  renderToStaticMarkup(createElement(USAMSite, slug ? { kind: "info", slug, initialLocale: locale, offerArabic } : { initialLocale: locale, offerArabic }));

describe("product registry", () => {
  it("has the six products, each complete in EN and AR", () => {
    expect(products.map((p) => p.id)).toEqual(["education", "career", "freelancing", "kids", "languages", "communities"]);
    for (const p of products) {
      for (const v of [p.name, p.arabicName, p.title, p.arabicTitle, p.description, p.arabicDescription, p.cta, p.arabicCta, p.task, p.arabicTask, p.tone]) expect(v, p.id).toBeTruthy();
      expect(p.features.length, p.id).toBe(p.arabicFeatures.length);
      expect(new URL(p.domain).hostname, p.id).toMatch(/\.usamif\.com$/);
      const price = PRODUCT_PRICING.find((x) => x.id === p.id);
      expect(new URL(price!.url).hostname, p.id).toBe(new URL(p.domain).hostname);
    }
  });

  it("every other list has all six", () => {
    for (const { id } of products) {
      expect(packageCards.some((c) => c.product === id), id).toBe(true);
      expect(HANDOFF_GOALS[id], id).toBeTruthy();
      expect(ENQUIRY_PRODUCTS, id).toContain(id);
      expect(GUIDE_INTENTS, id).toContain(id);
      expect(CONTENT_KEYS.some((k) => k.key === `product_${id}`), id).toBe(true);
      expect(publicProducts().some((p) => p.id === id), id).toBe(true);
    }
  });

  it.each(["en", "ar"] as const)("strip, footer, home, ecosystem, sitemap, status and contact show all six (%s)", (locale) => {
    const home = page(null, locale);
    const strip = home.slice(home.indexOf('class="discovery-strip"'), home.indexOf("<main"));
    const footer = home.slice(home.indexOf('id="footer-product"'), home.indexOf('id="footer-company"'));
    const main = home.slice(home.indexOf("<main"), home.indexOf("</main>"));
    const pages = ["ecosystem", "sitemap", "status"].map((s) => { const h = page(s, locale); return h.slice(h.indexOf("<main"), h.indexOf("</main>")); });
    const contact = page("contact", locale);
    for (const p of products) {
      for (const part of [strip, footer, main, ...pages]) expect(part, p.id).toContain(new URL(p.domain).hostname);
      expect(contact, p.id).toContain(`value="${p.id}"`);
    }
  });

  it("Explore finds Languages and Communities in both languages", () => {
    for (const [q, locale, id] of [["speaking", "en", "languages"], ["language", "en", "languages"], ["لغات", "ar", "languages"], ["community", "en", "communities"], ["مجتمع", "ar", "communities"]] as const)
      expect(searchPublic({ q, locale }).items.some((i) => i.productId === id), q).toBe(true);
  });
});

describe("guide words", () => {
  it.each([
    "I want to speak English", "learn English", "IELTS practice", "prepare for TOEFL", "improve my speaking", "I want to learn a language",
    "عايز أتكلم إنجليزي", "عايزة اتعلم لغة جديدة", "نفسي أحسن المحادثة بتاعتي", "عاوز كورس انجليزي", "محتاج أتكلم لغات", "إنجليزي من الأول",
  ])("languages: %s", (s) => expect(resolveGuideIntent(s)).toBe("languages"));
  it.each([
    "I want to join a community", "grow my network", "find a mentor", "networking with peers", "events near me", "professional communities",
    "عايز أنضم لمجتمع", "نفسي أوسع شبكة معارفي", "محتاج مرشد", "فين الفعاليات", "عايزة تعارف مهني", "مجتمع للمصممين",
  ])("communities: %s", (s) => expect(resolveGuideIntent(s)).toBe("communities"));
  it.each(["learn a programming language", "أريد تعلم لغة برمجة", "عايز اتعلم لغات البرمجة"])("a programming language is a skill: %s", (s) => expect(resolveGuideIntent(s)).toBe("education"));
  it.each(["English for a job interview", "find a mentor and a job", "I want to learn design and join a community"])("two goals ask: %s", (s) => expect(resolveGuideIntent(s)).toBe("clarify"));
  it("a child still wins", () => expect(resolveGuideIntent("ابني عايز يتعلم انجليزي")).toBe("kids"));
});

describe("text", () => {
  it("nothing says four products or platforms", () => {
    const html = (["en", "ar"] as const).flatMap((l) => [page(null, l), ...Object.keys(routes).map((s) => page(s, l))]).join("\n");
    expect(html).not.toMatch(/four (products|platforms)|(المنتجات|المنصات) الأربع|أربع(ة)? (منتجات|منصات)/i);
  });
  it("Arabic public copy uses the digits 0 to 9", () => {
    expect(JSON.stringify(siteCopy.ar)).not.toMatch(/[\u0660-\u0669]/);
    for (const f of ["components/enquiry-form.tsx", "components/contact-lead-form.tsx", "components/research-landing.tsx"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/[\u0660-\u0669]/);
  });
});

describe("offer Arabic", () => {
  it.each([["ar-EG,ar;q=0.9,en;q=0.8", true], ["ar", true], ["en-US,en;q=0.9,ar;q=0.8", false], ["en;q=0.5,ar;q=0.9", true], ["", false], [null, false], ["arn", false]])("%s", (h, want) => expect(prefersArabic(h)).toBe(want));
  it("shows only when asked and only on the English page", () => {
    expect(page(null, "en", true)).toContain("language-offer");
    expect(page(null, "en")).not.toContain("language-offer");
    expect(page(null, "ar", true)).not.toContain("language-offer");
  });
});
