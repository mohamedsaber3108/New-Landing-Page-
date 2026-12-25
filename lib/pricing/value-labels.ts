// Short codes used as feature values in the plans catalogue, with the text visitors read.
// For a value that is not here, staff type both languages in the admin.
export const VALUE_LABELS: Record<string, { en: string; ar: string }> = {
  "1 of 7": { en: "1 of 7", ar: "1 من 7" },
  "2 of 7": { en: "2 of 7", ar: "2 من 7" },
  "3/month": { en: "3 a month", ar: "3 في الشهر" },
  "5/month": { en: "5 a month", ar: "5 في الشهر" },
  "10/month": { en: "10 a month", ar: "10 في الشهر" },
  "5M": { en: "5 million", ar: "5 ملايين" },
  "10M": { en: "10 million", ar: "10 ملايين" },
  "25M": { en: "25 million", ar: "25 مليونًا" },
  annual: { en: "With the annual plan", ar: "مع الاشتراك السنوي" },
  monthly: { en: "Monthly", ar: "شهريًا" },
  weekly: { en: "Weekly", ar: "أسبوعيًا" },
  ongoing: { en: "Ongoing", ar: "مستمر" },
  trial: { en: "Trial", ar: "تجربة" },
  score: { en: "Score only", ar: "الدرجة فقط" },
  personal: { en: "Personal", ar: "شخصي" },
  "first-step": { en: "First step", ar: "الخطوة الأولى" },
  "open-events": { en: "Open events", ar: "الفعاليات المفتوحة" },
};
export const isValueCode = (v: string): boolean => Object.hasOwn(VALUE_LABELS, v);
