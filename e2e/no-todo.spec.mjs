// The built server (npm run build + npm start) must send no TODO text on /docs
// and the main public pages, in English and Arabic. TODO notes show only in npm run dev.
// /preview and /design-check were review pages; they are removed and must answer 404.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const BANNED = /TODO|مطلوب من المالك|owner to fill/i;
const docs = JSON.parse(readFileSync(new URL("../lib/docs/generated/docs.json", import.meta.url), "utf8"));
const PUBLIC = ["/", "/pricing", "/changelog", "/about", "/contact", "/status", "/sitemap"];

for (const locale of ["en", "ar"]) {
  test(`built /docs and public HTML has no TODO text (${locale})`, async ({ request }) => {
    test.setTimeout(180_000);
    const paths = ["/docs", ...docs.langs[locale].pages.map((p) => `/docs/${p.slug}`), ...PUBLIC];
    const bad = [];
    for (const path of paths) {
      const res = await request.get(path, { headers: { cookie: `usam-locale=${locale}` } });
      expect(res.status(), path).toBe(200);
      const m = (await res.text()).match(BANNED);
      if (m) bad.push(`${path}: "${m[0]}"`);
    }
    expect(bad).toEqual([]);
  });
}

test("the removed review pages answer 404", async ({ request }) => {
  for (const path of ["/preview", "/preview/pricing", "/design-check"]) expect((await request.get(path)).status(), path).toBe(404);
});
