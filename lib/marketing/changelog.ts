// Changelog entries: real changes to this website, taken from merged pull
// requests in mohamedsaber3108/New-Landing-Page- (PR number and merge date).
// Written for visitors. Add new entries at the top. No media yet (TODO: owner
// may add screenshots or clips per entry).

export type ChangelogEntry = { pr: number; date: string; en: { title: string; body: string }; ar: { title: string; body: string } };

export const CHANGELOG: ChangelogEntry[] = [
  {
    pr: 86, date: "2026-12-04",
    en: { title: "Clearer enterprise and government enquiries", body: "The form explains how a request is reviewed, says plainly when saving fails, and gives you a reference afterwards." },
    ar: { title: "طلبات أوضح للمؤسسات والجهات الحكومية", body: "يشرح النموذج طريقة مراجعة الطلب، ويوضح بصراحة إذا فشل الحفظ، ويعطيك رقمًا مرجعيًا بعد الإرسال." },
  },
  {
    pr: 85, date: "2026-12-04",
    en: { title: "Product destination cards", body: "Each product card shows the task it serves and where to check accounts and pricing, without invented facts." },
    ar: { title: "بطاقات وجهات المنتجات", body: "تعرض كل بطاقة منتج المهمة التي يخدمها وأين تتحقق من الحساب والأسعار، دون معلومات مخترعة." },
  },
  {
    pr: 83, date: "2026-12-04",
    en: { title: "Better Explore search", body: "Search understands English and Arabic words with the same meaning and suggests real alternatives." },
    ar: { title: "بحث أفضل في صفحة الاستكشاف", body: "يفهم البحث الكلمات العربية والإنجليزية ذات المعنى نفسه ويقترح بدائل حقيقية." },
  },
  {
    pr: 79, date: "2026-12-04",
    en: { title: "Easier navigation by keyboard and screen reader", body: "Menus, links and the phone menu were fixed after a full navigation audit." },
    ar: { title: "تنقل أسهل بلوحة المفاتيح وقارئ الشاشة", body: "أُصلحت القوائم والروابط وقائمة الهاتف بعد مراجعة كاملة للتنقل." },
  },
  {
    pr: 77, date: "2026-12-04",
    en: { title: "Accessibility pass on every main page", body: "Every main page is now checked automatically for accessibility problems." },
    ar: { title: "مراجعة إمكانية الوصول لكل الصفحات الرئيسية", body: "تُفحص كل صفحة رئيسية الآن تلقائيًا بحثًا عن مشكلات إمكانية الوصول." },
  },
  {
    pr: 76, date: "2026-12-04",
    en: { title: "New section backgrounds", body: "Light patterns behind the main sections, drawn in CSS and SVG so pages stay fast." },
    ar: { title: "خلفيات جديدة للأقسام", body: "أنماط خفيفة خلف الأقسام الرئيسية، مرسومة بـ CSS وSVG لتبقى الصفحات سريعة." },
  },
];
