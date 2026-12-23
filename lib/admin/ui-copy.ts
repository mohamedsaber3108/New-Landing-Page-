// Words used by the shared admin components (components/admin/ui). English and Arabic, same keys.
import type { AdminLocale } from "./copy";

export type UiCopy = {
  search: string; clearFilters: string; removeFilter: (name: string) => string; filters: string;
  all: string;
  selectAll: string; selectRow: string; selected: (n: number) => string; clearSelection: string;
  sortBy: (column: string) => string; sortedAsc: string; sortedDesc: string;
  page: (page: number, pages: number) => string; previous: string; next: string; shown: (from: number, to: number, total: number) => string;
  rowsPerPage: string;
  loading: string; retry: string; failed: string; noRows: string; noMatch: string;
  close: string; details: string; notes: string; activity: string; openDetails: (name: string) => string;
  status: { new: string; progress: string; waiting: string; done: string; failed: string };
  confirm: string; cancel: string; reason: string; reasonHint: (min: number, max: number) => string; reasonShort: string;
  required: string; optional: string;
  on: string; off: string;
};

export const uiCopy: Record<AdminLocale, UiCopy> = {
  en: {
    search: "Search", clearFilters: "Clear filters", removeFilter: (n) => `Remove filter: ${n}`, filters: "Filters",
    all: "All",
    selectAll: "Select all rows on this page", selectRow: "Select this row", selected: (n) => (n === 1 ? "1 selected" : `${n} selected`), clearSelection: "Clear selection",
    sortBy: (c) => `Sort by ${c}`, sortedAsc: "sorted ascending", sortedDesc: "sorted descending",
    page: (p, n) => `Page ${p} of ${n}`, previous: "Previous", next: "Next", shown: (a, b, t) => `Showing ${a} to ${b} of ${t}`,
    rowsPerPage: "Rows per page",
    loading: "Loading…", retry: "Try again", failed: "This could not be loaded.", noRows: "Nothing here yet.", noMatch: "Nothing matches these filters.",
    close: "Close", details: "Details", notes: "Notes", activity: "Activity", openDetails: (n) => `Open details: ${n}`,
    status: { new: "New", progress: "In progress", waiting: "Waiting", done: "Done", failed: "Failed" },
    confirm: "Confirm", cancel: "Cancel", reason: "Reason", reasonHint: (a, b) => `${a} to ${b} characters. It is kept in the activity log.`, reasonShort: "The reason is too short.",
    required: "required", optional: "optional",
    on: "On", off: "Off",
  },
  ar: {
    search: "بحث", clearFilters: "مسح التصفية", removeFilter: (n) => `إزالة التصفية: ${n}`, filters: "التصفية",
    all: "الكل",
    selectAll: "تحديد كل الصفوف في هذه الصفحة", selectRow: "تحديد هذا الصف", selected: (n) => (n === 1 ? "محدد واحد" : n === 2 ? "محددان" : `${n} محددة`), clearSelection: "إلغاء التحديد",
    sortBy: (c) => `الترتيب حسب ${c}`, sortedAsc: "مرتّب تصاعديًا", sortedDesc: "مرتّب تنازليًا",
    page: (p, n) => `الصفحة ${p} من ${n}`, previous: "السابق", next: "التالي", shown: (a, b, t) => `عرض ${a} إلى ${b} من ${t}`,
    rowsPerPage: "عدد الصفوف في الصفحة",
    loading: "جارٍ التحميل…", retry: "حاول مرة أخرى", failed: "تعذّر تحميل هذا الجزء.", noRows: "لا يوجد شيء هنا بعد.", noMatch: "لا شيء يطابق هذه التصفية.",
    close: "إغلاق", details: "التفاصيل", notes: "الملاحظات", activity: "النشاط", openDetails: (n) => `فتح التفاصيل: ${n}`,
    status: { new: "جديد", progress: "قيد التنفيذ", waiting: "بانتظار", done: "تم", failed: "فشل" },
    confirm: "تأكيد", cancel: "إلغاء", reason: "السبب", reasonHint: (a, b) => `من ${a} إلى ${b} حرفًا. يُحفظ في سجل النشاط.`, reasonShort: "السبب قصير جدًا.",
    required: "مطلوب", optional: "اختياري",
    on: "يعمل", off: "متوقف",
  },
};
