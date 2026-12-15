// Labels for the M4 and M5 preview pages. Headings and buttons only; facts come
// from lib/copy and data/products.ts, and every gap is a TODO.
import type { SiteLocale } from "@/lib/locale";

export const MK_PAGES = {
  en: {
    pricing: { eyebrow: "PRICING", title: ["Plans live with", "the products that use them."], monthly: "Monthly", yearly: "Yearly", period: "Billing period", compare: "Compare what each product offers", feature: "Feature", faq: "Questions about plans", seePrices: "See packages and prices on the product site", seePricing: "See pricing on the product site" },
    changelog: { eyebrow: "CHANGELOG", title: ["What changed", "on this site."], intro: "Real changes to usamif.com, newest first.", pr: (n: number) => `Change #${n}` },
    about: { eyebrow: "ABOUT", mission: "Our mission" },
    method: { eyebrow: "METHOD", title: ["How USAM", "approaches the work."], contents: "Contents" },
    security: { eyebrow: "SECURITY", title: ["Built with clear", "boundaries and care."], more: "Read the full Trust page", privacy: "Read the Privacy Policy" },
    contact: { eyebrow: "CONTACT", title: ["Start a conversation", "with USAM."] },
    legal: { eyebrow: "LEGAL" },
    demos: { dialog: "Open a dialog", dialogBody: "Dialogs fade and scale from .96 to 1 in .2s.", tooltip: "Hover for a tooltip", tooltipText: "Tooltips fade in .12s.", drawer: "Open a drawer", drawerBody: "Drawers slide with cubic-bezier(.32,.72,0,1).", close: "Close" },
  },
  ar: {
    pricing: { eyebrow: "الأسعار", title: ["الخطط تعيش", "داخل المنتجات التي تستخدمها."], monthly: "شهري", yearly: "سنوي", period: "فترة الفوترة", compare: "قارن ما يقدمه كل منتج", feature: "الميزة", faq: "أسئلة عن الخطط", seePrices: "اعرض الباقات والأسعار على موقع المنتج", seePricing: "اعرض صفحة الأسعار على موقع المنتج" },
    changelog: { eyebrow: "سجل التغييرات", title: ["ما الذي تغيّر", "في هذا الموقع."], intro: "تغييرات حقيقية على usamif.com، الأحدث أولًا.", pr: (n: number) => `تغيير رقم ${n}` },
    about: { eyebrow: "عن يوزام", mission: "رسالتنا" },
    method: { eyebrow: "المنهج", title: ["كيف تتعامل يوزام", "مع العمل."], contents: "المحتويات" },
    security: { eyebrow: "الأمان", title: ["مبنية بحدود", "واضحة وعناية."], more: "اقرأ صفحة الثقة كاملة", privacy: "اقرأ سياسة الخصوصية" },
    contact: { eyebrow: "تواصل", title: ["ابدأ حوارًا", "مع يوزام."] },
    legal: { eyebrow: "قانوني" },
    demos: { dialog: "افتح نافذة", dialogBody: "تظهر النوافذ بتلاشٍ وتكبير من .96 إلى 1 خلال .2 ثانية.", tooltip: "مرّر المؤشر لتلميح", tooltipText: "تظهر التلميحات خلال .12 ثانية.", drawer: "افتح درجًا جانبيًا", drawerBody: "ينزلق الدرج بمنحنى cubic-bezier(.32,.72,0,1).", close: "إغلاق" },
  },
} as const;

export type MkPageLabels = (typeof MK_PAGES)[SiteLocale];
