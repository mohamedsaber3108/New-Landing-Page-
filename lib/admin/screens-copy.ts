// Copy of the Products, Site switches and Page text screens (redesign P2.2: every admin string lives in lib/admin/*copy.ts).
import { REVIEW_DUE_DAYS } from "@/lib/product-review";

type Lang = "en" | "ar";

export const productsCopy = {
  en: {
    heading: "Product registry", intro: `The products the site links to. A check older than ${REVIEW_DUE_DAYS} days is flagged. Facts change only in a reviewed code change.`,
    site: "Site", account: "Account", pricing: "Pricing page", checked: "Facts checked", none: "not known yet",
    accounts: { required: "needed", not_required: "not needed", unknown: "not known yet" } as Record<string, string>,
    days: (n: number) => (n === 1 ? "1 day ago" : `${n} days ago`), due: "check due", ok: "up to date", bad: "date not readable",
  },
  ar: {
    heading: "سجل المنتجات", intro: `المنتجات التي يحيل إليها الموقع. يُعلَّم الفحص الأقدم من ${REVIEW_DUE_DAYS} يومًا. تتغير المعلومات فقط بتعديل مراجَع في الكود.`,
    site: "الموقع", account: "الحساب", pricing: "صفحة الأسعار", checked: "آخر فحص للمعلومات", none: "غير معروف بعد",
    accounts: { required: "مطلوب", not_required: "غير مطلوب", unknown: "غير معروف بعد" } as Record<string, string>,
    days: (n: number) => `منذ ${n} يوم`, due: "يحتاج فحصًا", ok: "محدّث", bad: "التاريخ غير مقروء",
  },
} as const;

export const flagsCopy = {
  en: {
    heading: "Site switches", intro: "Turn a part of the public site on or off. A change shows on the site within a minute.",
    loading: "Loading the switches…", failed: "The switches could not be loaded.", on: "On", off: "Off",
    byDefault: "built-in default", changedBy: (who: string, when: string) => `changed by ${who}, ${when}`,
    turnOn: "Turn on", turnOff: "Turn off", saving: "Saving…", cancel: "Cancel",
    confirm: (name: string, on: boolean) => `${on ? "Turn on" : "Turn off"} "${name}" for every visitor?`,
    done: (name: string, on: boolean) => `"${name}" is now ${on ? "on" : "off"}.`, refused: "The change was refused. Check the reason.", failedChange: "The switch could not be changed.",
    what: "Switch", change: "Change",
  },
  ar: {
    heading: "مفاتيح الموقع", intro: "شغّل جزءًا من الموقع العام أو أوقفه. يظهر التغيير على الموقع خلال دقيقة.",
    loading: "جارٍ تحميل المفاتيح…", failed: "تعذّر تحميل المفاتيح.", on: "يعمل", off: "متوقف",
    byDefault: "القيمة المدمجة", changedBy: (who: string, when: string) => `غيّره ${who}، ${when}`,
    turnOn: "تشغيل", turnOff: "إيقاف", saving: "جارٍ الحفظ…", cancel: "إلغاء",
    confirm: (name: string, on: boolean) => `${on ? "تشغيل" : "إيقاف"} «${name}» لكل الزوار؟`,
    done: (name: string, on: boolean) => `«${name}» الآن ${on ? "يعمل" : "متوقف"}.`, refused: "رُفض التغيير. تحقق من السبب.", failedChange: "تعذّر تغيير المفتاح.",
    what: "المفتاح", change: "التغيير",
  },
} as const;

export const faqCopy = {
  en: {
    heading: "Page text: FAQ", intro: "Edit the questions and answers on the FAQ page. A save makes a draft; only a Super Admin publishes it.",
    lang: { en: "English", ar: "Arabic" } as Record<Lang, string>, loading: "Loading the text…", failed: "The text could not be loaded.",
    fromDraft: "Showing the saved draft. It is not live.", fromPublished: "Showing the published text (live).", fromBuiltIn: "Showing the built-in text (live; nothing published yet).",
    q: (n: number) => `Question ${n}`, a: (n: number) => `Answer ${n}`,
    reason: "Reason for this change (5 to 200 characters, kept in the audit log)", save: "Save draft", discard: "Discard draft",
    saved: "Draft saved. It is not live.", discarded: "Draft discarded.", refused: "Refused: every question and answer needs text, and a reason is required.", failedSave: "The draft could not be saved.",
    publish: "Publish draft", reset: "Reset to built-in text", saving: "Saving…", cancel: "Cancel",
    confirmPublish: (l: string) => `Publish the draft FAQ (${l}) for every visitor?`, confirmReset: (l: string) => `Show the built-in FAQ (${l}) again for every visitor?`,
    published: (l: string) => `FAQ (${l}) published.`, wasReset: (l: string) => `FAQ (${l}) is back to the built-in text.`, failedPublish: "The change could not be made.",
    page: "Page", change: "Change", draftToLive: "draft → live", builtInToLive: "built-in text → live",
  },
  ar: {
    heading: "نص الصفحة: الأسئلة الشائعة", intro: "عدّل الأسئلة والأجوبة في صفحة الأسئلة الشائعة. الحفظ ينشئ مسودة، والنشر للمشرف العام فقط.",
    lang: { en: "الإنجليزية", ar: "العربية" } as Record<Lang, string>, loading: "جارٍ تحميل النص…", failed: "تعذّر تحميل النص.",
    fromDraft: "هذه هي المسودة المحفوظة، وهي ليست منشورة.", fromPublished: "هذا هو النص المنشور حاليًا.", fromBuiltIn: "هذا هو النص المدمج المنشور (لم يُنشر نص آخر بعد).",
    q: (n: number) => `السؤال ${n}`, a: (n: number) => `الجواب ${n}`,
    reason: "سبب هذا التغيير (من 5 إلى 200 حرف، ويُحفظ في سجل التدقيق)", save: "حفظ المسودة", discard: "حذف المسودة",
    saved: "حُفظت المسودة، وهي ليست منشورة.", discarded: "حُذفت المسودة.", refused: "رُفض: يحتاج كل سؤال وجواب إلى نص، والسبب مطلوب.", failedSave: "تعذّر حفظ المسودة.",
    publish: "نشر المسودة", reset: "العودة إلى النص المدمج", saving: "جارٍ الحفظ…", cancel: "إلغاء",
    confirmPublish: (l: string) => `هل تنشر مسودة الأسئلة الشائعة (${l}) لكل الزوار؟`, confirmReset: (l: string) => `هل تعرض الأسئلة الشائعة المدمجة (${l}) من جديد لكل الزوار؟`,
    published: (l: string) => `نُشرت الأسئلة الشائعة (${l}).`, wasReset: (l: string) => `عادت الأسئلة الشائعة (${l}) إلى النص المدمج.`, failedPublish: "تعذّر تنفيذ التغيير.",
    page: "الصفحة", change: "التغيير", draftToLive: "المسودة ← منشور", builtInToLive: "النص المدمج ← منشور",
  },
} as const;


// Overview "Needs attention", trends, My work and Recent activity (redesign P5).
export const attentionCopy = {
  en: {
    attentionTitle: "Needs your attention", nothing: "Nothing needs attention now.",
    items: {
      unassigned_leads: { title: "New leads with nobody assigned", definition: "Enquiries with status received and no assignee." },
      waiting_leads: { title: "Leads waiting too long", definition: "Enquiries still at status received after more than 2 working days (Friday and Saturday are not counted)." },
      privacy_deadline: { title: "Privacy requests near the deadline", definition: "Open requests received 20 or more days ago. The answer is due within 30 days." },
      failed_outbox: { title: "Failed notifications", definition: "Outbox events that failed or gave up." },
      products_down: { title: "Products failing their check", definition: "Products whose live status check is not operational." },
    } as Record<string, { title: string; definition: string }>,
    go: "Open the list", open: (title: string) => `Open the list: ${title}`,
    trendsTitle: "Trends", last7: "Last 7 days", last30: "Last 30 days",
    trend: { leads: "New leads", privacy: "New privacy requests" } as Record<string, string>,
    trendDefinition: "Rows created in the period. The small number is the period before it.",
    change: (now: number, before: number) => `${now} now, ${before} before`,
    mineTitle: "My work", mineDefinition: "Leads assigned to you that are not resolved or closed.", mineEmpty: "Nothing is assigned to you.",
    recentTitle: "Recent activity", recentDefinition: "The last 10 entries of the activity log, newest first.", recentNone: "No entries yet.",
    openLog: "Open the activity log", unreadable: "Could not read this number.", count: (n: number) => String(n),
  },
  ar: {
    attentionTitle: "يحتاج انتباهك", nothing: "لا شيء يحتاج انتباهًا الآن.",
    items: {
      unassigned_leads: { title: "عملاء جدد بلا مسؤول", definition: "استفسارات بحالة «مستلم» وليس لها مسؤول." },
      waiting_leads: { title: "عملاء ينتظرون وقتًا طويلًا", definition: "استفسارات ما زالت بحالة «مستلم» بعد أكثر من يومي عمل (الجمعة والسبت لا يُحسبان)." },
      privacy_deadline: { title: "طلبات خصوصية قرب الموعد النهائي", definition: "طلبات مفتوحة مرّ عليها 20 يومًا أو أكثر. الرد مطلوب خلال 30 يومًا." },
      failed_outbox: { title: "إشعارات فاشلة", definition: "أحداث صندوق الإرسال التي فشلت أو توقفت المحاولات." },
      products_down: { title: "منتجات فشل فحصها", definition: "منتجات فحص حالتها المباشر ليس «يعمل»." },
    } as Record<string, { title: string; definition: string }>,
    go: "افتح القائمة", open: (title: string) => `افتح القائمة: ${title}`,
    trendsTitle: "الاتجاهات", last7: "آخر 7 أيام", last30: "آخر 30 يومًا",
    trend: { leads: "عملاء جدد", privacy: "طلبات خصوصية جديدة" } as Record<string, string>,
    trendDefinition: "الصفوف التي أُنشئت في المدة. الرقم الصغير هو المدة التي قبلها.",
    change: (now: number, before: number) => `${now} الآن، و${before} قبلها`,
    mineTitle: "عملي", mineDefinition: "العملاء المحتملون المُسندون إليك ولم يُحلّوا ولم يُغلقوا.", mineEmpty: "لا شيء مُسند إليك.",
    recentTitle: "آخر النشاط", recentDefinition: "آخر 10 سجلات في سجل النشاط، الأحدث أولًا.", recentNone: "لا توجد سجلات بعد.",
    openLog: "افتح سجل النشاط", unreadable: "تعذّرت قراءة هذا الرقم.", count: (n: number) => String(n),
  },
} as const;
