// Component-only test for the shared USAM logo. It imports nothing but the
// component and its CSS, so other USAM sites copy it unchanged with
// components/usam-logo.tsx, components/usam-logo.css and the two PNGs.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { USAM_LOGO_FILES, UsamLogo } from "@/components/usam-logo";

const render = (props: Parameters<typeof UsamLogo>[0]) => renderToStaticMarkup(createElement(UsamLogo, props));

describe("UsamLogo", () => {
  it("the size constants match the real PNG headers", () => {
    for (const file of Object.values(USAM_LOGO_FILES)) {
      const png = readFileSync(`public${file.src}`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], file.src).toEqual([file.width, file.height]);
    }
  });

  it("always has alt, width and height (ratio kept)", () => {
    const html = render({ variant: "full", height: 44 });
    expect(html).toContain('src="/brand/usam-logo.png"');
    expect(html).toContain('alt="USAM"');
    expect(html).toContain('height="44"');
    expect(html).toContain(`width="${Math.round((44 * 900) / 491)}"`);
    expect(render({ variant: "nav", height: 48 })).toContain('width="86"');
  });

  it("href makes a link named USAM home (English and Arabic)", () => {
    expect(render({ href: "/" })).toMatch(/^<a href="\/" class="usam-logo usam-logo-full" aria-label="USAM home">/);
    expect(render({ href: "/", locale: "ar" })).toContain('aria-label="الصفحة الرئيسية لـ USAM"');
  });

  it("linkAs renders the site's own link component", () => {
    const Custom = ({ href, className, children, ...rest }: { href: string; className?: string; "aria-label"?: string; children?: ReactNode }) =>
      createElement("a", { href, className, "aria-label": rest["aria-label"], "data-soft": "yes" }, children);
    expect(render({ href: "/", linkAs: Custom })).toMatch(/^<a href="\/" class="usam-logo usam-logo-full" aria-label="USAM home" data-soft="yes">/);
  });

  it("priority loads eagerly; default is lazy", () => {
    expect(render({ priority: true })).toContain('loading="eager"');
    expect(render({})).toContain('loading="lazy"');
  });

  it("tone adds a class; auto adds none", () => {
    expect(render({ tone: "light" })).toContain('class="usam-logo usam-logo-full usam-logo-light"');
    expect(render({ tone: "dark" })).toContain('class="usam-logo usam-logo-full usam-logo-dark"');
    expect(render({})).toContain('class="usam-logo usam-logo-full"');
  });

  it("CSS: dark via a usam-dark ancestor or tone light; forced colours keep the logo visible", () => {
    const css = readFileSync("components/usam-logo.css", "utf8");
    expect(css).toContain(".usam-dark .usam-logo:not(.usam-logo-dark) img,.usam-logo-light img{filter:invert(1);mix-blend-mode:screen}");
    expect(css).toContain("@media (forced-colors:active){.usam-logo img{mix-blend-mode:normal!important;filter:none!important;forced-color-adjust:none;background:#fff}}");
  });
});
