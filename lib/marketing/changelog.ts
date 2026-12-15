// Changelog entries: real changes to this website, taken from merged pull
// requests in mohamedsaber3108/New-Landing-Page- (PR number and merge date).
// Written for visitors. Add new entries at the top.

export type ChangelogEntry = { pr: number; date: string; en: { title: string; body: string }; ar: { title: string; body: string } };

export const CHANGELOG: ChangelogEntry[] = [
  {
    pr: 102, date: "2026-12-15",
    en: { title: "This changelog, prices on the pricing page, clearer page titles", body: "A changelog page, published price cards on the pricing page, Sign up and Learn links in the Docs, its own title and description for every page, and lighter logo files." },
    ar: { title: "سجل التغييرات، والأسعار في صفحة الأسعار، وعناوين أوضح للصفحات", body: "صفحة لسجل التغييرات، وبطاقات الأسعار المنشورة في صفحة الأسعار، ورابطا إنشاء حساب وتعلّم في التوثيق، وعنوان ووصف خاصان لكل صفحة، وملفات شعار أخف." },
  },
  {
    pr: 101, date: "2026-12-15",
    en: { title: "Full USAM Docs and USAM Communities", body: "55 Docs pages in English and Arabic, new Communities and Developers sections, USAM Communities in the footer and product bar, and published plans and prices from each product site." },
    ar: { title: "توثيق يوزام كاملًا ويوزام للمجتمعات", body: "55 صفحة توثيق بالعربية والإنجليزية، وقسما المجتمعات وللمطورين، ويوزام للمجتمعات في التذييل وشريط المنتجات، والباقات والأسعار المنشورة من موقع كل منتج." },
  },
  {
    pr: 97, date: "2026-12-12",
    en: { title: "USAM Docs", body: "A Docs portal at /docs with search in English and Arabic, a table of contents on every page and a phone menu." },
    ar: { title: "توثيق يوزام", body: "بوابة توثيق فيها بحث بالعربية والإنجليزية، وفهرس في كل صفحة، وقائمة للهاتف." },
  },
  {
    pr: 96, date: "2026-12-12",
    en: { title: "New footer and installable web app", body: "A clearer five-column footer with LinkedIn, Facebook and Instagram, USAM Languages in the product list, and an install button where the browser supports it." },
    ar: { title: "تذييل جديد وتطبيق ويب قابل للتثبيت", body: "تذييل أوضح بخمسة أعمدة مع لينكدإن وفيسبوك وإنستغرام، ويوزام للغات في قائمة المنتجات، وزر تثبيت حيث يدعمه المتصفح." },
  },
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
    ar: { title: "خلفيات جديدة للأقسام", body: "أنماط خفيفة خلف الأقسام الرئيسية، مرسومة بالكود دون صور ثقيلة لتبقى الصفحات سريعة." },
  },
];
