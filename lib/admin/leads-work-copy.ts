// Copy of the leads workflow added in redesign P6.6 (search, duplicates, detail page, notes, reply templates).
import type { AdminLocale } from "./copy";

export type ReplyTemplate = { id: string; name: string; text: (lead: { name: string; reference: string }) => string };

export const leadsWorkCopy = {
  en: {
    search: "Search the leads shown", searchHint: "Reference, name, e-mail or organization. Searches only the leads loaded below.",
    shownOf: (n: number, all: number) => `${n} of ${all} loaded leads match.`,
    duplicate: (n: number) => (n === 1 ? "Same e-mail as 1 other lead" : `Same e-mail as ${n} other leads`),
    openDetails: "Open details", back: "Back to all leads", notFound: "This lead was not found.", loadingLead: "Loading the lead…",
    notes: "Notes", notesIntro: "Notes are for staff only. Type @ and a name to mention a colleague.", noNotes: "No notes yet.",
    addNote: "Add a note", noteLabel: "New note", noteSave: "Save note", noteSaving: "Saving…", noteSaved: "Note saved.", noteFailed: "The note could not be saved.",
    noteEmpty: "Write the note first.", notesFailed: "The notes could not be loaded.", mentioned: "Mentioned", by: (who: string) => `by ${who}`, someone: "the shared token",
    replies: "Reply templates", repliesIntro: "Pick a template, check the text, then copy it into your e-mail.", template: "Template",
    copy: "Copy the text", copied: "Copied. Paste it into your e-mail.", copyFailed: "Copy did not work. Select the text and copy it.",
    templates: [
      { id: "thanks", name: "Thank you, we are on it", text: (l) => `Hello ${l.name},\n\nThank you for writing to USAM (reference ${l.reference}). We have your message and a member of the team is looking at it. We will reply within 2 working days.\n\nThe USAM team` },
      { id: "more", name: "We need a few more details", text: (l) => `Hello ${l.name},\n\nThank you for your message (reference ${l.reference}). To help you well, could you tell us a little more: what you want to achieve, for how many people, and by when?\n\nThe USAM team` },
      { id: "call", name: "Let us book a call", text: (l) => `Hello ${l.name},\n\nThank you for your interest (reference ${l.reference}). The best next step is a short call. Please reply with two or three times that suit you.\n\nThe USAM team` },
      { id: "closed", name: "Closing the request", text: (l) => `Hello ${l.name},\n\nWe are closing request ${l.reference} for now. If you still need help, just reply to this e-mail and we will open it again.\n\nThe USAM team` },
    ] as ReplyTemplate[],
  },
  ar: {
    search: "ابحث في العملاء المعروضين", searchHint: "الرقم المرجعي أو الاسم أو البريد أو الجهة. يبحث فقط في العملاء المحمّلين أدناه.",
    shownOf: (n: number, all: number) => `${n} من ${all} عميلًا محمّلًا يطابقون البحث.`,
    duplicate: (n: number) => (n === 1 ? "نفس البريد مع عميل آخر" : `نفس البريد مع ${n} عملاء آخرين`),
    openDetails: "فتح التفاصيل", back: "العودة إلى كل العملاء", notFound: "لم يُعثر على هذا العميل.", loadingLead: "جارٍ تحميل العميل…",
    notes: "الملاحظات", notesIntro: "الملاحظات للموظفين فقط. اكتب @ ثم اسم زميل لتذكره.", noNotes: "لا توجد ملاحظات بعد.",
    addNote: "إضافة ملاحظة", noteLabel: "ملاحظة جديدة", noteSave: "حفظ الملاحظة", noteSaving: "جارٍ الحفظ…", noteSaved: "حُفظت الملاحظة.", noteFailed: "تعذّر حفظ الملاحظة.",
    noteEmpty: "اكتب الملاحظة أولًا.", notesFailed: "تعذّر تحميل الملاحظات.", mentioned: "مذكور", by: (who: string) => `بواسطة ${who}`, someone: "الرمز المشترك",
    replies: "قوالب الردود", repliesIntro: "اختر قالبًا وراجع النص ثم انسخه إلى بريدك.", template: "القالب",
    copy: "نسخ النص", copied: "تم النسخ. الصقه في بريدك.", copyFailed: "لم ينجح النسخ. حدّد النص وانسخه.",
    templates: [
      { id: "thanks", name: "شكرًا، نعمل على طلبك", text: (l) => `مرحبًا ${l.name}،\n\nشكرًا لتواصلك مع يوزام (الرقم المرجعي ${l.reference}). وصلتنا رسالتك ويراجعها أحد أفراد الفريق. سنرد خلال يومي عمل.\n\nفريق يوزام` },
      { id: "more", name: "نحتاج بعض التفاصيل", text: (l) => `مرحبًا ${l.name}،\n\nشكرًا لرسالتك (الرقم المرجعي ${l.reference}). لنساعدك جيدًا، هل تخبرنا أكثر: ماذا تريد أن تحقق، ولكم شخص، ومتى؟\n\nفريق يوزام` },
      { id: "call", name: "لنحدد مكالمة", text: (l) => `مرحبًا ${l.name}،\n\nشكرًا لاهتمامك (الرقم المرجعي ${l.reference}). أفضل خطوة تالية هي مكالمة قصيرة. أرسل لنا وقتين أو ثلاثة تناسبك.\n\nفريق يوزام` },
      { id: "closed", name: "إغلاق الطلب", text: (l) => `مرحبًا ${l.name}،\n\nنغلق الطلب ${l.reference} الآن. إن احتجت مساعدة بعد، ردّ على هذه الرسالة وسنفتحه مجددًا.\n\nفريق يوزام` },
    ] as ReplyTemplate[],
  },
} as const satisfies Record<AdminLocale, unknown>;
