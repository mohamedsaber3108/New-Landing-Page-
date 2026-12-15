// Footer columns (owner decisions F0, 2026-12-10).
// Platforms: the products in data/products.ts, then USAM Languages (direct link, no ?from=usam).
// Company (About, Trust, FAQ, Contact), Resources, Connect (LinkedIn, Facebook, Instagram, Contact us, address and e-mail),
// Legal (8 policy pages incl. Privacy Requests, then Cookie Settings).
// Docs is shown in Resources since /docs went live (D5).
// Not shown until a real target exists: Features, Careers, Downloads (until the PWA can install),
// X, YouTube, GitHub, Community. No "#" links. No destination appears twice in one footer, except the two
// owner-approved pairs (/privacy-requests and /contact).
// One labelled <nav>; every column is a list; DOM order is Platforms, Company, Resources, Connect, Legal, copyright.

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAMSite } from "@/components/usam-site";
import { products } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";
import { siteCopy } from "@/lib/copy";
import { COMMUNITIES_URL, LANGUAGES_URL, SOCIAL_LINKS } from "@/lib/footer-links";

const footerOf = (locale: "en" | "ar") =>
  /<footer class="site-footer[\s\S]*?<\/footer>/.exec(renderToStaticMarkup(createElement(USAMSite, { initialLocale: locale })))![0];

const IDS = ["footer-product", "footer-company", "footer-resources", "footer-connect", "footer-legal"];

describe.each(["en", "ar"] as const)("footer (%s)", (locale) => {
  const html = footerOf(locale);
  const f = siteCopy[locale].footer;
  const col = (id: string) => {
    const start = html.indexOf(`id="${id}"`);
    const next = IDS[IDS.indexOf(id) + 1];
    return html.slice(start, next ? html.indexOf(`id="${next}"`) : html.indexOf("<small>"));
  };

  it("five columns in order inside one labelled nav, then the copyright row", () => {
    expect(html).toContain(`<nav class="footer-columns" aria-label="${f.navLabel}">`);
    const order = IDS.map((id) => html.indexOf(`id="${id}"`));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html.indexOf("<small>")).toBeGreaterThan(order[4]);
    for (const id of IDS) expect(html).toContain(`<ul id="${id}-list" aria-labelledby="${id}">`);
  });

  it("Platforms lists the products, then USAM Languages and USAM Communities with direct links", () => {
    const hrefs = [...col("footer-product").matchAll(/<a href="([^"]+)" target="_blank" rel="noreferrer">/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    expect(hrefs).toEqual([...products.map((p) => handoffUrl(p.id, { lang: locale })), LANGUAGES_URL, COMMUNITIES_URL]);
    expect(LANGUAGES_URL).not.toContain("from=usam");
    expect(COMMUNITIES_URL).toBe("https://communities.usamif.com/");
  });

  it("Company and Resources hold the agreed pages; Legal keeps the policies and the Cookie Settings button", () => {
    expect(f.companyLinks.map((l) => l.href)).toEqual(["/about", "/trust", "/faq", "/contact"]);
    expect(f.resourcesLinks.map((l) => l.href)).toEqual(["/how-it-works", "/pricing", "/guide", "/status", "/changelog", "/sitemap", "/privacy-requests", "/docs"]);
    const resources = col("footer-resources");
    for (const href of ["/for-individuals", "/for-enterprises", "/government", "/kids", ...f.resourcesLinks.map((l) => l.href)]) expect(resources).toContain(`href="${href}"`);
    const legal = col("footer-legal");
    expect(legal).toContain('class="footer-cookie-btn"');
    for (const l of f.legalLinks) expect(legal).toContain(`href="${l.href}"`);
    expect(f.legalLinks.map((l) => l.href)).toContain("/privacy-requests");
  });

  it("Connect: LinkedIn, Facebook, Instagram, Contact us, then address and support e-mail", () => {
    const connect = col("footer-connect");
    expect(SOCIAL_LINKS.map((l) => l.id)).toEqual(["linkedin", "facebook", "instagram"]);
    for (const l of SOCIAL_LINKS) expect(connect).toContain(`href="${l.href}"`);
    expect(connect).toContain('href="/contact"');
    expect(connect).toContain("support@usamif.com");
    expect(connect.indexOf("facebook.com")).toBeLessThan(connect.indexOf('href="/contact"'));
    expect(connect.indexOf('href="/contact"')).toBeLessThan(connect.indexOf("support@usamif.com"));
  });

  it("no dead or invented links, no duplicate destination", () => {
    expect(html).not.toMatch(/href="#"/);
    expect(html).not.toMatch(/twitter\.com|x\.com|youtube\.com|github\.com|\/careers|\/downloads/i);
    // D5: /docs is live, so Docs is in Resources, right after Your Privacy Choices.
    const resources = col("footer-resources");
    expect(resources.indexOf('href="/docs"')).toBeGreaterThan(resources.indexOf('href="/privacy-requests"'));
    expect(html).not.toMatch(/Masar|Rasheed|Daleel|Azouz|Simulations/);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    // Owner-approved pairs (v2 task file, F2 step 1 and 2): Privacy Requests (Legal) with Your Privacy Choices
    // (Resources), and Contact (Company) with Contact us (Connect). Each pair shares one destination.
    const allowed = new Set(["/privacy-requests", "/contact"]);
    const dupes = hrefs.filter((h, i) => hrefs.indexOf(h) !== i);
    expect([...new Set(dupes)].filter((h) => !allowed.has(h))).toEqual([]);
    for (const h of allowed) expect(hrefs.filter((x) => x === h)).toHaveLength(2);
  });

  it("the install button is hidden on the server (shown only when the PWA can install)", () => {
    expect(html).not.toContain("footer-install-btn");
  });
});
