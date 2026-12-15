// GET /api/v1/faqs?locale= (handoff C06) — published FAQ answers.
// R14c: a FAQ text published in the admin area (lib/content/faq.ts) is returned;
// without one, the built-in answers are returned as before.
import { newRequestId, ok } from "@/lib/api/envelope";
import { publicFaqs, type Locale } from "@/lib/api/content";
import { readFaqEntry } from "@/lib/content/faq";

export async function GET(request: Request) {
  const requestId = newRequestId();
  const locale: Locale = new URL(request.url).searchParams.get("locale") === "ar" ? "ar" : "en";
  const published = await readFaqEntry(locale, "published");
  const faqs = published.ok && published.entry
    ? published.entry.items.map((f, i) => ({ id: `faq-${i + 1}`, question: f.title, answer: f.body }))
    : publicFaqs(locale);
  return ok({ faqs }, { requestId });
}
