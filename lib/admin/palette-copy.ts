// LM-ADM-14 copy: palette and tour, EN and AR with the same keys (test/admin-palette.test.ts).
import type { AdminLocale } from "./copy";

export type PaletteCopy = {
  open: string; title: string; hint: string; label: string; shortcut: string; count: (n: number) => string;
  tourAgain: string; tourLabel: string; step: (n: number, total: number) => string; next: string; done: string; skip: string;
  steps: Array<{ title: string; body: string }>;
  /** R20 (PR 71 low): announced after a pick, so a screen reader hears where focus landed. */
  opened: (section: string) => string;
};

export const paletteCopy: Record<AdminLocale, PaletteCopy> = {
  en: {
    open: "Search sections", title: "Search sections", label: "Section name", shortcut: "Ctrl+K / ⌘K",
    hint: "Type to filter. Up and Down move, Enter opens, Escape closes.",
    count: (n) => (n === 0 ? "No sections match." : n === 1 ? "1 section matches." : `${n} sections match.`),
    tourAgain: "Show tour again", tourLabel: "Quick tour", step: (n, total) => `Step ${n} of ${total}`,
    next: "Next", done: "Done", skip: "Skip", opened: (s) => `Opened: ${s}.`,
    steps: [
      { title: "The menu groups", body: "The menu has three groups: Work, People and privacy, and System. You only see the sections your role may open." },
      { title: "Search with a shortcut", body: "Press Ctrl+K (Command+K on a Mac), or use the Search sections button, to jump to a section by name." },
      { title: "Loading, errors and Try again", body: "Each screen says when it is loading, empty or failed, and when its data may be old. If it failed, press Try again in that area." },
    ],
  },
  ar: {
    open: "بحث في الأقسام", title: "بحث في الأقسام", label: "اسم القسم", shortcut: "Ctrl+K / ⌘K",
    hint: "اكتب للتصفية. السهمان للتنقل، وEnter للفتح، وEscape للإغلاق.",
    count: (n) => (n === 0 ? "لا توجد أقسام مطابقة." : n === 1 ? "قسم واحد مطابق." : n === 2 ? "قسمان مطابقان." : n <= 10 ? `${n} أقسام مطابقة.` : `${n} قسمًا مطابقًا.`),
    tourAgain: "أعد عرض الجولة", tourLabel: "جولة سريعة", step: (n, total) => `الخطوة ${n} من ${total}`,
    next: "التالي", done: "تم", skip: "تخطَّ", opened: (s) => `تم فتح: ${s}.`,
    steps: [
      { title: "مجموعات القائمة", body: "القائمة في ثلاث مجموعات: العمل، والأشخاص والخصوصية، والنظام. ترى فقط الأقسام التي يسمح بها دورك." },
      { title: "البحث باختصار لوحة المفاتيح", body: "اضغط Ctrl+K (أو Command+K على جهاز Mac)، أو استخدم زر «بحث في الأقسام»، للانتقال إلى قسم باسمه." },
      { title: "التحميل والأخطاء وإعادة المحاولة", body: "تعرض كل شاشة حالة التحميل أو الفراغ أو الفشل، وتنبّه إذا كانت بياناتها قديمة. عند الفشل اضغط «حاول مرة أخرى» في ذلك الجزء." },
    ],
  },
};
