// The built server (npm run build + npm start) must send no TODO text on /docs,
// /preview and /design-check pages, in English and Arabic. TODO notes show only in npm run dev.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const BANNED = /TODO|مطلوب من المالك|owner to fill/i;
const docs = JSON.parse(readFileSync(new URL("../lib/docs/generated/docs.json", import.meta.url), "utf8"));
const PREVIEW = ["/preview", "/preview/individuals", "/preview/enterprises", "/preview/government", "/preview/kids", "/preview/education", "/preview/career", "/preview/freelancing", "/preview/pricing", "/preview/customers", "/preview/customers/story", "/preview/changelog", "/preview/about", "/preview/careers", "/preview/method", "/preview/security", "/preview/contact", ...["privacy", "terms", "cookies", "refunds", "payments", "ai-use", "privacy-requests"].map((t) => `/preview/legal/${t}`), "/design-check"];

for (const locale of ["en", "ar"]) {
  test(`built /docs, /preview and /design-check HTML has no TODO text (${locale})`, async ({ request }) => {
    test.setTimeout(180_000);
    const paths = ["/docs", ...docs.langs[locale].pages.map((p) => `/docs/${p.slug}`), ...PREVIEW];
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
