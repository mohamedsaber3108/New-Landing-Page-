// M1 to M5 preview copy, English and Arabic.
// Facts come only from the site's own copy (lib/copy), data/products.ts and
// lib/site-contact.ts. Short UI labels are new. Anything USAM has not
// supplied is a TODO note that the page shows as a TODO, never as a fact.

import { siteCopy } from "@/lib/copy";
import type { SiteLocale as Locale } from "@/lib/locale";

export const MK_UI = {
  en: {
    preview: "Preview: not live. This page is for review only.",
    nav: { home: "Home", individuals: "Individuals", enterprises: "Enterprises", pricing: "Pricing", changelog: "Changelog", about: "About", docs: "Docs" },
    language: "العربية",
    languageLabel: "Read this page in Arabic",
    dark: "Use dark mode",
    light: "Use light mode",
    start: "Start with your goal",
    explore: "Explore the products",
    learnMore: "Learn more",
    open: "Open",
    todo: "TODO, owner to fill:",
    comingSoon: "Coming soon",
    opensNewTab: ", opens in a new tab",
    changelogTitle: "Recent changes to this site",
    changelogLink: "See all changes",
    finalTitle: "Not sure where to begin?",
    finalBody: "Describe what you want to achieve. The guide points you to the right product.",
    finalCta: "Open the guide",
    mockTitle: "Your goal",
    mockTyped: "I want to learn a new skill and find work",
    mockStatus: "Matching your goal",
    mockResult: "Suggested start",
    skip: "Skip to content",
  },
  ar: {
    preview: "معاينة: غير منشورة. هذه الصفحة للمراجعة فقط.",
    nav: { home: "الرئيسية", individuals: "الأفراد", enterprises: "المؤسسات", pricing: "الأسعار", changelog: "سجل التغييرات", about: "عن يوزام", docs: "التوثيق" },
    language: "English",
    languageLabel: "اقرأ هذه الصفحة بالإنجليزية",
    dark: "استخدم الوضع الداكن",
    light: "استخدم الوضع الفاتح",
    start: "ابدأ بهدفك",
    explore: "استكشف المنتجات",
    learnMore: "اعرف المزيد",
    open: "افتح",
    todo: "مطلوب من المالك:",
    comingSoon: "قريبًا",
    opensNewTab: "، يفتح في تبويب جديد",
    changelogTitle: "آخر التغييرات على هذا الموقع",
    changelogLink: "كل التغييرات",
    finalTitle: "لست متأكدًا من أين تبدأ؟",
    finalBody: "صف ما تريد تحقيقه، وسيوجهك الدليل إلى المنتج المناسب.",
    finalCta: "افتح الدليل",
    mockTitle: "هدفك",
    mockTyped: "أريد تعلم مهارة جديدة والعثور على عمل",
    mockStatus: "نطابق هدفك",
    mockResult: "نقطة البداية المقترحة",
    skip: "انتقل إلى المحتوى",
  },
} as const;

export type MkLabels = (typeof MK_UI)[Locale];

/** Hero text: the site's own home heading and intro (lib/copy). */
export function heroCopy(locale: Locale) {
  const h = siteCopy[locale].home;
  return { kicker: h.kicker, line1: h.heading.line1, line2: `${h.heading.em} ${h.heading.line3}`, intro: h.intro };
}
