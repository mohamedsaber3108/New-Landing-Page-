// LM-SHR-03: words for the admin toast, in both languages. Kept apart from
// lib/admin/copy.ts so that file is untouched. The parity test checks the keys.
import type { AdminLocale } from "./copy";

export type ToastCopy = { close: string; done: string; problem: string };

export const toastCopy: Record<AdminLocale, ToastCopy> = {
  en: { close: "Close message", done: "Done", problem: "Problem" },
  ar: { close: "إغلاق الرسالة", done: "تم", problem: "مشكلة" },
};
