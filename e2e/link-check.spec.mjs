// LM-TST-16: every internal link in the header, the phone menu and the footer returns 200.
// Pages "/" and "/about", English and Arabic, desktop 1280 and phone 390 (phone menu opened and expanded).
// Internal links (same origin or starting with "/"): de-duplicated, #fragment removed, requested with the
// page's request context (redirects followed), status 200 expected; each failure names its source.
// The X-Real-IP header only avoids the app's rate limits on a server that trusts it
// (our nginx sets it); it is not proof of a client address.
// mailto:, tel: and external links are not fetched: only checked to be well-formed, and target=_blank
// links must carry rel noopener (rel noreferrer also counts, it implies noopener in browsers).
import { test, expect } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const LOCALES = ["en", "ar"];
const PAGES = ["/", "/about"];
// Same framework error texts as e2e/route-smoke.spec.mjs.
const ERROR_TEXT = /This page could not be found|Application error|Internal Server Error|Unhandled Runtime Error|Something went wrong|Server Error/i;
const VIEWPORTS = [
  { name: "desktop", size: { width: 1280, height: 900 } },
  { name: "phone", size: { width: 390, height: 844 } },
];

let ipSeq = 0;

const COLLECT = (root) =>
  Array.from(document.querySelectorAll(`${root} a[href]`)).map((a) => ({
    href: a.getAttribute("href") ?? "",
    target: a.getAttribute("target") ?? "",
    rel: a.getAttribute("rel") ?? "",
    text: (a.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40),
  }));

for (const locale of LOCALES) {
  for (const path of PAGES) {
    for (const vp of VIEWPORTS) {
      test(`links on ${path} (${locale}, ${vp.name} ${vp.size.width}px)`, async ({ browser, baseURL }) => {
        ipSeq += 1;
        const context = await browser.newContext({ viewport: vp.size, reducedMotion: "reduce", extraHTTPHeaders: { "X-Real-IP": `10.88.0.${ipSeq}` } });
        try {
          await context.addCookies([{ name: "usam-locale", value: locale, url: baseURL }]);
          const page = await context.newPage();
          await page.goto(baseURL + path);
          // Wait until React has attached to the menu button (same wait as e2e/nav-a11y.spec.mjs).
          await page.waitForFunction(() => {
            const el = document.querySelector(".menu-button");
            return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
          });

          const found = []; // { source, href, target, rel, text }
          const add = (source, list) => {
            for (const l of list) found.push({ source, ...l });
          };
          add("header", await page.evaluate(COLLECT, ".site-header"));
          if (vp.name === "phone") {
            await page.locator(".menu-button").click();
            await expect(page.locator("#mobile-nav")).toBeVisible();
            add("phone menu", await page.evaluate(COLLECT, "#mobile-nav"));
            const toggles = await page.locator(".mobile-nav-toggle").count();
            for (let i = 0; i < toggles; i += 1) {
              const toggle = page.locator(".mobile-nav-toggle").nth(i);
              // Open this section if it is closed (the menu may be an accordion), and prove it is open
              // before reading, so no section's links can be missed silently.
              if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
              await expect(toggle).toHaveAttribute("aria-expanded", "true");
              add("phone menu", await page.evaluate(COLLECT, "#mobile-nav"));
            }
          }
          add("footer", await page.evaluate(COLLECT, ".site-footer"));
          expect(found.length, "links were found").toBeGreaterThan(10);

          const origin = new URL(baseURL).origin;
          const here = page.url();
          const internal = new Map(); // url without fragment -> first "source text"
          const problems = [];
          let externalCount = 0;
          for (const l of found) {
            const where = `${l.source} "${l.text}" (${l.href})`;
            if (/^mailto:/i.test(l.href)) {
              externalCount += 1;
              if (!/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+/i.test(l.href)) problems.push(`malformed mailto: ${where}`);
              continue;
            }
            if (/^tel:/i.test(l.href)) {
              externalCount += 1;
              if (!/^tel:\+?[\d\s().-]{5,}$/i.test(l.href)) problems.push(`malformed tel: ${where}`);
              continue;
            }
            let url;
            try {
              url = new URL(l.href, here);
            } catch {
              problems.push(`not a URL: ${where}`);
              continue;
            }
            if (url.origin === origin) {
              url.hash = "";
              if (!internal.has(url.href)) internal.set(url.href, where);
              continue;
            }
            externalCount += 1;
            if (url.protocol !== "https:" && url.protocol !== "http:") problems.push(`unexpected protocol: ${where}`);
            else if (l.target === "_blank" && !/\b(noopener|noreferrer)\b/i.test(l.rel)) problems.push(`target=_blank without rel noopener: ${where}`);
          }

          for (const [href, source] of internal) {
            const res = await page.request.get(href, { maxRedirects: 5, failOnStatusCode: false });
            if (res.status() !== 200) { problems.push(`${res.status()} for ${href}, from ${source}`); continue; }
            // R20 (PR 82 review low): a 200 is not enough. An HTML page must have a
            // heading with text and must not be an error shell (same texts as route-smoke).
            if (!(res.headers()["content-type"] ?? "").includes("text/html")) continue;
            const html = await res.text();
            if (!/<h1[^>]*>\s*(?:<[^>]+>\s*)*[^<\s]/i.test(html)) problems.push(`no h1 with text on ${href}, from ${source}`);
            if (ERROR_TEXT.test(html.replace(/<script[\s\S]*?<\/script>/gi, ""))) problems.push(`error text on ${href}, from ${source}`);
          }

          console.log(`link-check ${path} [${locale} ${vp.name}]: ${internal.size} internal URLs fetched, ${externalCount} mailto/tel/external checked, ${found.length} links seen`);
          expect(problems, "link problems").toEqual([]);
        } finally {
          await context.close();
        }
      });
    }
  }
}
