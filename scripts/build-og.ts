// Build-time Open Graph images: title + USAM mark on the brand background, EN and AR.
// Run with: npm run og:build   (writes PNG files to public/og/, which are committed)
// No runtime image service: the site only serves these static files.
// Chromium draws the text, so Arabic letters join and run right to left correctly.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
// Playwright is a dev tool that CI installs only for the e2e job, so it is loaded by name at run time.
const playwrightName = "@playwright/test";
const { chromium } = (await import(playwrightName)) as { chromium: { launch: () => Promise<any> } }; // eslint-disable-line @typescript-eslint/no-explicit-any
import { routes } from "@/data/products";
import { siteCopy } from "@/lib/copy";
import { siteMetadata } from "@/lib/site-metadata";
import { DOCS_UI } from "@/lib/docs/ui";

const ROOT = process.cwd();
const OUT = join(ROOT, "public", "og");
const logo = `data:image/png;base64,${readFileSync(join(ROOT, "public/brand/usam-logo.png")).toString("base64")}`;
const kufi = `data:font/woff2;base64,${readFileSync(join(ROOT, "public/fonts/noto-kufi-arabic-arabic-700-normal.woff2")).toString("base64")}`;
const sans = `data:font/woff2;base64,${readFileSync(join(ROOT, "public/fonts/noto-sans-arabic-arabic-400-normal.woff2")).toString("base64")}`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function html(locale: "en" | "ar", title: string, line: string) {
  const ar = locale === "ar";
  return `<!doctype html><html lang="${locale}" dir="${ar ? "rtl" : "ltr"}"><head><meta charset="utf-8"><style>
@font-face{font-family:K;src:url(${kufi}) format("woff2");font-weight:700}
@font-face{font-family:S;src:url(${sans}) format("woff2");font-weight:400}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#082f2c;color:#f1f5f4;font-family:${ar ? "S, sans-serif" : "'Noto Sans', 'DejaVu Sans', sans-serif"};display:flex;flex-direction:column;justify-content:space-between;padding:64px 72px;border-top:12px solid #d9a940}
.mark{background:#fff;border-radius:18px;padding:14px 22px;width:max-content}
.mark img{height:64px;display:block}
h1{font-family:${ar ? "K, S, sans-serif" : "'Noto Sans', 'DejaVu Sans', sans-serif"};font-weight:700;font-size:${ar ? 64 : 62}px;line-height:${ar ? 1.5 : 1.15};max-width:1020px}
p{font-size:28px;line-height:${ar ? 1.9 : 1.4};color:#b9cfcb;max-width:1000px}
</style></head><body><div class="mark"><img src="${logo}" alt=""></div><div><h1>${esc(title)}</h1><p>${esc(line)}</p></div></body></html>`;
}

type Item = { file: string; title: string; line: string };
function items(locale: "en" | "ar"): Item[] {
  const home = siteMetadata(locale);
  const out: Item[] = [{ file: `home-${locale}`, title: String(home.title), line: String(home.description) }];
  for (const slug of Object.keys(routes)) {
    const page = siteCopy[locale].routes[slug] ?? routes[slug];
    out.push({ file: `${slug}-${locale}`, title: page.title.replace(/[.。]$/, ""), line: page.intro });
  }
  out.push({ file: `docs-${locale}`, title: DOCS_UI[locale].homeTitle, line: DOCS_UI[locale].homeSubtitle });
  return out;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
let n = 0;
for (const locale of ["en", "ar"] as const) {
  for (const it of items(locale)) {
    await page.setContent(html(locale, it.title, it.line), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(OUT, `${it.file}.png`) });
    n++;
  }
}
await browser.close();
console.log(`og: wrote ${n} images to public/og`);
