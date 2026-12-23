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
      { title: "The side menu", body: "The menu on the side groups the screens: Home, Inbox, Website, Legal, Team, System and your account. You only see the screens your role may open. Each screen has its own address, so a refresh keeps you where you are." },
      { title: "Search with a shortcut", body: "Press Ctrl+K (Command+K on a Mac), or use the Search sections button, to jump to a section by name." },
      { title: "Loading, errors and Try again", body: "Each screen says when it is loading, empty or failed, and when its data may be old. If it failed, press Try again in that area." },
      { title: "Drafts before anything goes live", body: "Text you change on the website is saved as a draft first. You check it in English and Arabic, then a Super Admin publishes it. Every change asks for a short reason and is kept in the activity log." },
      { title: "Help on every screen", body: "Press the ? button at the top of any screen for a short explanation of what it shows and what you can do there. You can see this tour again from My account." },
    ],
  },
  ar: {
    open: "بحث في الأقسام", title: "بحث في الأقسام", label: "اسم القسم", shortcut: "Ctrl+K / ⌘K",
    hint: "اكتب للتصفية. السهمان للتنقل، وEnter للفتح، وEscape للإغلاق.",
    count: (n) => (n === 0 ? "لا توجد أقسام مطابقة." : n === 1 ? "قسم واحد مطابق." : n === 2 ? "قسمان مطابقان." : n <= 10 ? `${n} أقسام مطابقة.` : `${n} قسمًا مطابقًا.`),
    tourAgain: "أعد عرض الجولة", tourLabel: "جولة سريعة", step: (n, total) => `الخطوة ${n} من ${total}`,
    next: "التالي", done: "تم", skip: "تخطَّ", opened: (s) => `تم فتح: ${s}.`,
    steps: [
      { title: "القائمة الجانبية", body: "تجمع القائمة الجانبية الشاشات في: الرئيسية والوارد والموقع والقانونية والفريق والنظام وحسابي. ترى فقط الشاشات التي يسمح بها دورك. لكل شاشة عنوانها الخاص، فالتحديث يبقيك في مكانك." },
      { title: "البحث باختصار لوحة المفاتيح", body: "اضغط Ctrl+K (أو Command+K على جهاز Mac)، أو استخدم زر «بحث في الأقسام»، للانتقال إلى قسم باسمه." },
      { title: "التحميل والأخطاء وإعادة المحاولة", body: "تعرض كل شاشة حالة التحميل أو الفراغ أو الفشل، وتنبّه إذا كانت بياناتها قديمة. عند الفشل اضغط «حاول مرة أخرى» في ذلك الجزء." },
      { title: "المسودة قبل النشر", body: "أي نص تغيّره في الموقع يُحفظ أولًا كمسودة. تراجعه بالإنجليزية والعربية، ثم ينشره المدير العام. كل تغيير يطلب سببًا قصيرًا ويُحفظ في سجل النشاط." },
      { title: "مساعدة في كل شاشة", body: "اضغط زر ؟ أعلى أي شاشة لشرح قصير لما تعرضه وما يمكنك فعله فيها. يمكنك إعادة عرض هذه الجولة من «حسابي»." },
    ],
  },
};
