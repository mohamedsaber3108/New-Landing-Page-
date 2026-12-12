// Labels for the M4 and M5 preview pages. Headings and buttons only; facts come
// from lib/copy and data/products.ts, and every gap is a TODO.
import type { SiteLocale } from "@/lib/locale";

export const MK_PAGES = {
  en: {
    pricing: { eyebrow: "PRICING", title: ["Plans live with", "the products that use them."], monthly: "Monthly", yearly: "Yearly", period: "Billing period", priceTodo: (p: string) => `${p} price for this product.`, compare: "Compare what each product offers", feature: "Feature", faq: "Questions about plans", open: "See plans in the product" },
    customers: { eyebrow: "CUSTOMERS", title: ["Stories from people", "who use USAM."], intro: "Real stories will appear here once customers agree to share them.", storyTitle: "Customer story", storyBody: "Company, result and a short muted clip.", storyTodo: "a real customer name, quote, numbers and a clip, with written consent.", template: "See the story page layout" },
    story: { eyebrow: "CUSTOMER STORY", title: ["Story title", "goes here."], quote: "Pull quote from the customer.", stats: ["Result one", "Result two", "Result three"], todo: "the customer, their words, real numbers and permission to publish. Nothing on this page is a real story yet." },
    changelog: { eyebrow: "CHANGELOG", title: ["What changed", "on this site."], intro: "Real changes to usamif.com, newest first.", pr: (n: number) => `Change #${n}`, mediaTodo: "a screenshot or short clip for this change (optional)." },
    about: { eyebrow: "ABOUT", mission: "Our mission", team: "Team", teamTodo: "team names, roles and photos.", backers: "Backers", backersTodo: "backers and partners USAM may name in public." },
    careers: { eyebrow: "CAREERS", title: ["Work with", "USAM."], roles: "Open roles", none: "No open roles are listed yet.", todo: "open roles (title, team, place, link to apply)." },
    method: { eyebrow: "METHOD", title: ["How USAM", "approaches the work."], contents: "Contents" },
    security: { eyebrow: "SECURITY", title: ["Built with clear", "boundaries and care."], more: "Read the full Trust page", privacy: "Read the Privacy Policy" },
    contact: { eyebrow: "CONTACT", title: ["Start a conversation", "with USAM."] },
    legal: { eyebrow: "LEGAL" },
    demos: { dialog: "Open a dialog", dialogBody: "Dialogs fade and scale from .96 to 1 in .2s.", tooltip: "Hover for a tooltip", tooltipText: "Tooltips fade in .12s.", drawer: "Open a drawer", drawerBody: "Drawers slide with cubic-bezier(.32,.72,0,1).", close: "Close" },
  },
  ar: {
    pricing: { eyebrow: "الأسعار", title: ["الخطط تعيش", "داخل المنتجات التي تستخدمها."], monthly: "شهري", yearly: "سنوي", period: "فترة الفوترة", priceTodo: (p: string) => `سعر ${p} لهذا المنتج.`, compare: "قارن ما يقدمه كل منتج", feature: "الميزة", faq: "أسئلة عن الخطط", open: "اعرض الخطط داخل المنتج" },
    customers: { eyebrow: "العملاء", title: ["قصص من أشخاص", "يستخدمون يوزام."], intro: "ستظهر هنا قصص حقيقية عندما يوافق العملاء على مشاركتها.", storyTitle: "قصة عميل", storyBody: "الجهة والنتيجة ومقطع قصير صامت.", storyTodo: "اسم عميل حقيقي واقتباس وأرقام ومقطع، مع موافقة مكتوبة.", template: "اعرض تصميم صفحة القصة" },
    story: { eyebrow: "قصة عميل", title: ["عنوان القصة", "هنا."], quote: "اقتباس بارز من العميل.", stats: ["النتيجة الأولى", "النتيجة الثانية", "النتيجة الثالثة"], todo: "العميل وكلماته وأرقام حقيقية وإذن النشر. لا شيء في هذه الصفحة قصة حقيقية بعد." },
    changelog: { eyebrow: "سجل التغييرات", title: ["ما الذي تغيّر", "في هذا الموقع."], intro: "تغييرات حقيقية على usamif.com، الأحدث أولًا.", pr: (n: number) => `تغيير رقم ${n}`, mediaTodo: "صورة أو مقطع قصير لهذا التغيير (اختياري)." },
    about: { eyebrow: "عن يوزام", mission: "رسالتنا", team: "الفريق", teamTodo: "أسماء الفريق وأدوارهم وصورهم.", backers: "الداعمون", backersTodo: "الداعمون والشركاء الذين يمكن ليوزام ذكرهم علنًا." },
    careers: { eyebrow: "الوظائف", title: ["اعمل مع", "يوزام."], roles: "الوظائف المتاحة", none: "لا توجد وظائف معلنة بعد.", todo: "الوظائف المتاحة (المسمى والفريق والمكان ورابط التقديم)." },
    method: { eyebrow: "المنهج", title: ["كيف تتعامل يوزام", "مع العمل."], contents: "المحتويات" },
    security: { eyebrow: "الأمان", title: ["مبنية بحدود", "واضحة وعناية."], more: "اقرأ صفحة الثقة كاملة", privacy: "اقرأ سياسة الخصوصية" },
    contact: { eyebrow: "تواصل", title: ["ابدأ حوارًا", "مع يوزام."] },
    legal: { eyebrow: "قانوني" },
    demos: { dialog: "افتح نافذة", dialogBody: "تظهر النوافذ بتلاشٍ وتكبير من .96 إلى 1 خلال .2 ثانية.", tooltip: "مرّر المؤشر لتلميح", tooltipText: "تظهر التلميحات خلال .12 ثانية.", drawer: "افتح درجًا جانبيًا", drawerBody: "ينزلق الدرج بمنحنى cubic-bezier(.32,.72,0,1).", close: "إغلاق" },
  },
} as const;

export type MkPageLabels = (typeof MK_PAGES)[SiteLocale];
