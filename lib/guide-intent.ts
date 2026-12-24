import type { ProductId } from "@/data/products";

export type GuideIntent = ProductId | "clarify" | "unknown";

/** Local wayfinding only. No model call, external request, or implied account transfer. */
export function resolveGuideIntent(input: string): GuideIntent {
  const text = input
    .toLowerCase().normalize("NFKC").replace(/[أإآ]/g, "ا").replace(/[\u064B-\u065F]/g, "")
    // A programming language is a skill, not a spoken language.
    .replace(/programming languages?|(ال)?لغ(ه|ة|ات) (ال)?برمج\S*/g, "course");
  if (/(\b(child|kids?|parents?|son|daughter)\b|طفل|اطفال|ابني|بنتي|اولاد)/.test(text)) return "kids";
  const learn = /(\b(learn|learning|course|study|skill|practice)\b|تعلم|اتعلم|مهار|كورس|دراس|تدريب)/.test(text);
  const career = /(\b(jobs?|career|cv|resume|interview|salary)\b|وظيف|كارير|سيره|مقابل|توظيف)/.test(text);
  const work = /(\b(freelanc\w*|hire|client|contractor)\b|مستقل|عمل حر|فريلانس|عميل|خبير|ينفذ)/.test(text);
  const project = /(\b(project|team)\b|مشروع|فريق)/.test(text);
  const language = /(\b(english|languages?|ielts|toefl)\b|\bspeak\w*\b(?! (to|with)\b)|انجليز|لغ[هة]|لغات|اتكلم(?! مع)|محادث)/.test(text);
  const community = /(\b(communit(y|ies)|network\w*|mentor\w*|events?)\b|مجتمع|تعارف|شبك[هة]|مرشد|فعالي)/.test(text);
  // Two different goals in one sentence: ask. Learning a language is one goal.
  const goals = [learn && !language, language, community].filter(Boolean).length;
  if (goals > 1 || (goals === 1 && (career || work))) return "clarify";
  if (language) return "languages";
  if (community) return "communities";
  if (work) return "freelancing";
  if (learn) return "education";
  if (career) return "career";
  if (project) return "clarify";
  return "unknown";
}
