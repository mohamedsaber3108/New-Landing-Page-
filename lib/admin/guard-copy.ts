// LM-ADM-13: copy for the shared reason + preview confirm step (EN and AR, same
// keys: test/admin-guard.test.ts). Each screen keeps its own sentence per action.
import type { AdminLocale } from "./copy";
import { REASON_MAX, REASON_MIN } from "./reason";

type Guard = {
  previewHeading: string; reasonLabel: string; reasonHint: string; cancel: string; count: (n: number) => string;
  person: string; status: string; role: string; policy: string; version: string; file: string; filters: string; rows: string;
  none: string; all: string; exportWhat: string; exportRows: string; change: (from: string, to: string) => string;
};

export const guardCopy: Record<AdminLocale, Guard> = {
  en: {
    previewHeading: "What will change",
    reasonLabel: "Reason",
    reasonHint: `Required: ${REASON_MIN} to ${REASON_MAX} characters, plain text. It is saved in the audit log.`,
    cancel: "Cancel",
    count: (n) => `${n} of ${REASON_MAX} characters`,
    person: "Person", status: "Status", role: "Role", policy: "Policy", version: "Version", file: "File", filters: "Filters", rows: "Rows",
    none: "none (draft text)", all: "all",
    exportWhat: "Leads, CSV file", exportRows: "all matching leads, at most 10,000",
    change: (from, to) => `${from} → ${to}`,
  },
  ar: {
    previewHeading: "ما الذي سيتغير",
    reasonLabel: "السبب",
    reasonHint: `مطلوب: من ${REASON_MIN} إلى ${REASON_MAX} حرفًا، نص عادي. يُحفظ في سجل التدقيق.`,
    cancel: "إلغاء",
    count: (n) => `${n} من ${REASON_MAX} حرفًا`,
    person: "الشخص", status: "الحالة", role: "الدور", policy: "السياسة", version: "الإصدار", file: "الملف", filters: "عوامل التصفية", rows: "الصفوف",
    none: "لا يوجد (نص مسودة)", all: "الكل",
    exportWhat: "العملاء، ملف CSV", exportRows: "كل العملاء المطابقين، بحد أقصى 10,000",
    change: (from, to) => `من ${from} إلى ${to}`,
  },
};
