# قائمة الإغلاق

كل بند من الملفين: `USAM-next-round-for-kiro.md` و`USAM-admin-redesign-for-kiro.md`.

الحالة: `Done` تم، `Not done` لم يتم بعد، `Needs owner` ينتظر قرارك أو موافقتك.

آخر نسخة حية: `79a941c`.

## الجولة القادمة: الأسعار والنصوص والحركة والمزايا

### A. صفحة الأسعار

| البند | الحالة | الدليل |
| --- | --- | --- |
| A1 ست بطاقات بنفس الشكل، والزر يفتح صفحة أسعار المنتج | Done | PR 115، `/pricing` |
| A2 حذف كل سعر واسم خطة وعملة | Done | PR 115، `lib/marketing/prices.ts` |
| A3 إعادة كتابة المقدمات الأربع بنص إيجابي | Done | PR 115 |
| A4 حذف سطر "الحساب والأسعار" من بطاقات المنتجات | Done | PR 115، `test/product-facts.test.ts` |
| A5 صفحة Docs للخطط بلا أسعار وبروابط المنتجات | Done | PR 115، `content/docs/*/payments-and-billing/plans.mdx` |
| A6 اختبار: لا عملة بجوار رقم خارج الصفحات القانونية | Done | PR 115، `test/no-public-prices.test.ts` (يفحص النصوص والمكوّنات والوثائق) |

### B. تنظيف النصوص

| البند | الحالة | الدليل |
| --- | --- | --- |
| B1 البحث عن التواريخ والكلمات الممنوعة وقائمة بالنتائج | Done | PR 116 (القائمة في وصف الطلب) |
| B2 إعادة كتابة كل نتيجة بجملة إيجابية | Done | PR 116، `test/public-copy-clean.test.ts` |
| B3 عدم عرض حقل `updated` في Docs | Done | PR 116 |
| B4 فحص حالة حقيقي للمنتجات الستة | Done | PR 116، `https://usamif.com/api/v1/status` |

### C. الحركة في الموقع

| البند | الحالة | الدليل |
| --- | --- | --- |
| C1 انتقال الصفحات (View Transitions) والرأس والذيل ثابتان | Done | PR 117، `app/motion-site.css` |
| C2 الرأس: خلفية عند التمرير، قوائم، خط الرابط النشط ينزلق | Done | PR 117 |
| C3 عنوان الصفحة الرئيسية: كلمات بالتتابع، أقل من 900 مللي ثانية، مرة في الزيارة | Done | PR 117 |
| C4 ظهور الأقسام ثم البطاقات بفارق 40 مللي ثانية | Done | PR 117 |
| C5 البطاقات: رفع 2px وضغط 0.98 | Done | PR 117 |
| C6 الأزرار والروابط: السهم يتحرك 2px | Done | PR 117 |
| C7 أيقونات شريط المنتجات | Done | PR 117 |
| C8 خطوات "كيف تعمل" تضيء بالتمرير وخط التقدم يمتلئ | Done | PR 126، `app/motion-site.css` |
| C9 الأسئلة الشائعة وقوائم الذيل: ارتفاع متحرك وسهم يدور | Done | PR 117 |
| C10 Docs: تلاشي الصفحة، علامة الفهرس تنزلق، حوار البحث، الدرج | Done | PR 126، `components/docs/docs-toc.tsx` |
| C11 النماذج: خط التركيز ينمو، وعلامة النجاح ترسم | Done | PR 117 |
| C12 هيكل التحميل فقط حيث يتأخر المحتوى | Done | لا يوجد محتوى يتأخر في الموقع العام، فلم يُضف |
| C-قواعد: transform وopacity فقط، CLS تحت 0.1، دعم تقليل الحركة، RTL | Done | PR 117، Lighthouse: الرئيسية 66 قبل وبعد، Docs 70 ثم 69، Kids 67 ثم 67، CLS أقل من 0.002 |
| C-تسليم: خريطة الحركة في وصف الطلب | Done | PR 117 |
| C-تسليم: تسجيل شاشة للرئيسية والمنتج وDocs وقائمة الهاتف، EN وAR | Done | أُرسلت أربعة ملفات webm إلى لوحة التحكم (إنجليزي وعربي، سطح المكتب والهاتف) |

### D. عشر مزايا

| البند | الحالة | الدليل |
| --- | --- | --- |
| D1 فحص حالة حقيقي للمنتجات | Done | PR 116 |
| D2 JSON-LD: Organization وWebSite وBreadcrumbList وFAQPage | Done | PR 118، `lib/seo/json-ld.ts` |
| D2-تحقق التحقق بأداة Rich Results من Google | Needs owner | أداة Google تطلب reCAPTCHA (لا أستطيع حلّه). فحصت الموقع الحي 2026-12-23: `/` فيه Organization وWebSite، و`/faq` فيه FAQPage بـ 6 أسئلة، كلها JSON-LD صالح. افتح الرابطين في متصفحك واضغط Test URL |
| D3 hreflang وcanonical لكل صفحة | Done | PR 118 (الموقع يختار اللغة بكوكي على نفس الرابط) |
| D4 صور Open Graph لكل صفحة، EN وAR | Done | PR 122، `public/og`، `npm run og:build` |
| D5 `llms.txt` و`llms-full.txt` | Done | PR 119، `https://usamif.com/llms.txt` |
| D6 `security.txt` | Done | PR 119، `https://usamif.com/.well-known/security.txt` |
| D7 "هل كانت مفيدة؟" مع عدّاد في لوحة الإدارة | Done | PR 120 |
| D8 نسخ الصفحة وفتحها في ChatGPT وClaude | Done | PR 121 |
| D9 اقتراح التحليلات بدون تثبيت | Done | PR 123، `docs/proposals/D9-analytics.md` (قرارك: لا الآن) |
| D10 اقتراح مراقبة الأخطاء بدون تثبيت | Done | PR 123، `docs/proposals/D10-error-monitoring.md` (قرارك: لا الآن) |

### E و F

| البند | الحالة | الدليل |
| --- | --- | --- |
| E مراجع المصادر المفتوحة: لا حزمة بلا استخدام | Done | لم تُضف حزمة جديدة في الجولة |
| F التقرير النهائي: جدول، آخر نسخة، CI، الترحيلات، أمر النشر | Done | الرد النهائي بعد دمج PR 133 |

## إعادة تصميم لوحة الإدارة

### P1. الشكل والتنقل

| البند | الحالة | الدليل |
| --- | --- | --- |
| P1.1 الهيكل: قائمة جانبية 260px، شريط علوي 56px، محتوى 1200px، درج تحت 1024px | Done | PR 124 |
| P1.2 مجموعات القائمة بأيقونة واسم لكل بند | Done | PR 124 + PR (P6a): بند "الإعلانات" وبند "تقييم الصفحات" في مجموعة الموقع، بأيقونة؛ `test/admin-layout.test.ts` |
| P1.3 رابط لكل شاشة، والتحديث والرجوع يعملان | Done | PR 124 + PR 133: `/admin/leads/<رقم>` لكل عميل؛ e2e "lead detail page" (تحديث ورجوع)؛ `test/lead-notes.test.ts` |
| P1.4 الشريط العلوي: الشعار، الشاشة، البيئة، البحث، اللغة، الاسم والدور، الخروج | Done | PR 124 |
| P1.5 كل شاشة: عنوان وجملة وزر رئيسي في طرف النهاية | Done | PR 133: `components/admin/ui/admin-main-action.tsx`، نص لكل شاشة في `shell-copy.ts`؛ `test/admin-help.test.ts` |
| P1.6 حذف قائمة الصلاحيات وإضافة شاشة الأدوار | Done | PR 124 |
| P1.7 مسار التنقل في صفحات التفاصيل | Done | PR 133: مسار "العملاء المحتملون › الرقم" في `admin-lead-detail.tsx`؛ e2e "lead detail page" |
| P1-متبقي حذف العناوين القديمة المكررة | Done | PR 125 |

### P2. العربية أولًا

| البند | الحالة | الدليل |
| --- | --- | --- |
| P2.1 العربية افتراضية والاختيار محفوظ في حساب الموظف على الخادم | Done | PR 129: `drizzle/0014_staff_language.sql` + down file + `test/staff-language.test.ts`؛ المالك وافق |
| P2.2 كل النصوص من ملفات النسخ، مع اختبار يفشل عند نص ثابت | Done | PR (P2)، `test/admin-copy-only.test.ts`، `lib/admin/screens-copy.ts` |
| P2.3 اختبار: لا كلمات إنجليزية في الإدارة العربية | Done | PR (P2)، `test/admin-arabic-clean.test.ts`، اختبار e2e "Arabic screens contain no English UI words" |
| P2.4 الخطوط والارتفاع 1.9 والأرقام الغربية واتجاه المعرفات | Done | PR (P2)، `app/admin/admin.css` |
| P2.5 تواريخ نسبية بتوقيت القاهرة مع التاريخ الكامل في التلميح | Done | PR (P2)، `lib/admin/time.ts`، `test/admin-time.test.ts` |
| P2.6 مراجعة صياغة عربية مهنية وقائمة المصطلحات المشكوك فيها | Done | PR (P2): قائمة المصطلحات المشكوك فيها في وصف الطلب |

### P3. نظام التصميم

| البند | الحالة | الدليل |
| --- | --- | --- |
| P3.1 PageHeader | Done | PR (P3)، `components/admin/ui/admin-page-header.tsx` (يستخدمه الهيكل في كل شاشة) |
| P3.2 DataTable: فرز، رأس ثابت، تحديد وإجراءات جماعية، ترقيم، حالات، بطاقات على الهاتف | Done | `admin-data-table.tsx` + اختبار؛ مستخدم في شاشة "تقييم الصفحات" (فرز وبطاقات على الهاتف)، `test/admin-feedback-table.test.ts` |
| P3.3 FilterBar: بحث ورقائق والحالة في الرابط | Done | `admin-filter-bar.tsx` + اختبار؛ مستخدم في "تقييم الصفحات"؛ شاشة العملاء لها بحث وفلاتر خاصة بها (P6.6) |
| P3.4 StatusBadge: نص ولون | Done | PR (P3)، `admin-status-badge.tsx` يعمل في العملاء وطلبات الخصوصية وقائمة البريد وسجل النشاط |
| P3.5 DetailPanel: تفاصيل وملاحظات ونشاط | Done | `admin-detail-panel.tsx` + اختبار. تفاصيل العميل صارت صفحة كاملة `/admin/leads/<رقم>` (P1.3) بدل لوحة جانبية |
| P3.6 عناصر النماذج: Field وSelect وTextarea وCheckbox وSwitch وDatePicker | Done | PR (P3)، `admin-form.tsx` (Field وSelect وTextarea وCheckbox وSwitch وDateField) |
| P3.7 ConfirmDialog بسبب وخطوة أمان | Done | PR (P3)، `admin-confirm-dialog.tsx` |
| P3.8 التنبيهات (Toasts) | Done | موجودة من قبل، `components/admin/ui/admin-toast.tsx` |
| P3.9 Tooltip | Done | PR (P3)، `admin-tooltip.tsx` |
| P3.10 EmptyState بخطوة تالية واضحة | Done | PR (P3)، `admin-empty-state.tsx` |
| P3.11 الألوان: نصف قطر 18px، خط رفيع، لون مميز واحد، فاتح وداكن | Done | PR (P3)، `app/admin/admin.css` (نصف قطر 18px، خط رفيع، لون مميز واحد، فاتح وداكن، اختيار المظهر في "حسابي") |
| P3.12 الحركة بمفاتيح الموقع وتتوقف عند تقليل الحركة | Done | PR (P3)، حركة بمفاتيح الموقع وتتوقف عند تقليل الحركة |

### P4. سهولة الوصول

| البند | الحالة | الدليل |
| --- | --- | --- |
| P4.1 لوحة المفاتيح: حلقة تركيز 3px، رابط تخطٍّ، أسهم، Esc | Done | اختبارات `e2e/admin.spec.mjs` بلوحة المفاتيح (تسجيل الدخول، Esc، حبس التركيز، Ctrl+K) |
| P4.2 قارئ الشاشة: معالم، h1 واحد، ترتيب العناوين، جداول، مناطق حية، aria-current وaria-sort | Done | `e2e/admin-a11y.spec.mjs`: axe بكل الأقواس (heading-order وregion وtable وaria) على 14 شاشة؛ العناوين h2/h3 تحت h1 |
| P4.3 أهداف 44px، تباين، تكبير 200% و400%، تباعد النص | Done | axe على 16 شاشة × EN/AR × فاتح/داكن؛ e2e "admin reflow 320px and text spacing" (400% وWCAG 1.4.12) على كل الشاشات |
| P4.4 تحذير الخمول قبل دقيقتين وعدم فقدان النص غير المحفوظ | Done | تحذير الخمول موجود من قبل (admin.spec "idle warning")؛ حارس التغييرات غير المحفوظة `lib/admin/unsaved.ts` + `test/admin-unsaved.test.ts` على محرري FAQ والسياسات |
| P4.5 اختبار axe على كل شاشة وPlaywright بلوحة المفاتيح فقط | Done | `e2e/admin-a11y.spec.mjs` (8 تشغيلات، 0 مخالفات)؛ مسارات لوحة المفاتيح في `e2e/admin.spec.mjs` |

### P5. نظرة عامة تقول ماذا تفعل اليوم

| البند | الحالة | الدليل |
| --- | --- | --- |
| P5.1 "يحتاج انتباهك" مع روابط للقوائم المفلترة | Done | `lib/api/admin-attention.ts`، `components/admin/admin-attention.tsx`؛ العملاء الجدد بلا مسؤول والمنتظرون يفتحون قائمة العملاء مفلترة؛ طلبات الخصوصية والإشعارات الفاشلة والمنتجات تفتح الشاشة بلا فلتر |
| P5.2 عدّادات مع اتجاه 7 أيام و30 يومًا | Done | `test/admin-overview.test.ts` (windowCounts)؛ أشرطة CSS بلا مكتبات |
| P5.3 "عملي": ما أُسند لي | Done | كتلة "عملي" تفتح العملاء المحتملين مفلترين على المسؤول |
| P5.4 آخر 10 أنشطة | Done | كتلة "آخر النشاط" لمن لديه صلاحية سجل النشاط؛ تُستبعد قراءات النظرة العامة |
| P5.5 كل رقم يقول ما يعدّه ويرتبط بقائمته | Done | كل رقم له تعريف مكتوب ورابط؛ الرقم غير المقروء يقول ذلك ولا يظهر صفرًا |

### P6. تحكم أكبر في الموقع العام

| البند | الحالة | الدليل |
| --- | --- | --- |
| P6.0 قواعد مشتركة: مسودة، معاينة EN وAR، نشر بصلاحية وخطوة أمان، سجل، استرجاع بنقرة، منع النشر إذا لغة فارغة | Done | PR (P6a): `app/api/v1/admin/content/entry/route.ts`، `components/admin/admin-content-editor.tsx`، migration `0015_content_versions` + down؛ `test/page-text.test.ts` |
| P6.1 الصفحات والنصوص: الرئيسية والتواصل والأسئلة الشائعة وقائمة بباقي النصوص | Done | PR (P6a): `components/admin/admin-pages.tsx` (تبويبات)، الموقع يقرأ النص المنشور (`lib/content/public-overrides.ts`)؛ e2e "home page text" |
| P6.2 الإعلانات: شريط واحد بنصين ورابط وبداية ونهاية | Done | PR (P6a): `/admin/announcements`، `components/site-notices.tsx`، `GET /api/v1/site-notices`؛ `test/site-notices.test.ts` (بتوقيت القاهرة) |
| P6.3 المنتجات: تعديل الوصف والوسوم والرابطين | Done | PR (P6a): "تعديل النص والروابط" لكل منتج؛ الروابط https على usamif.com فقط؛ `test/page-text.test.ts`، `test/site-notices.test.ts` |
| P6.4 مفاتيح الموقع: الإعلان، نموذج التواصل، رسالة الصيانة | Done | PR (P6a): مفاتيح `announcement_banner` و`contact_form` و`maintenance` في `lib/flags.ts` + رسائلها قابلة للتعديل |
| P6.5 جدول "هل كانت مفيدة؟" لكل صفحة (قراءة فقط) | Done | PR (P6a): `/admin/page-feedback`، `GET /api/v1/admin/feedback` (أعداد فقط) |
| P6.6 سير عمل العملاء المحتملين: بحث وفلاتر وإسناد وحالة وملاحظات وقوالب ردود وتصدير ومكرّرات | Done | PR 133: بحث، علامة "نفس البريد"، صفحة تفاصيل، ملاحظات مع @ (migration `0016_lead_notes`)، 4 قوالب ردود، التصدير والفلاتر والإسناد كما كانت؛ `test/lead-notes.test.ts` |
| P6.7 الموظفون: دعوة ودور وتعطيل وإعادة MFA وكلمة السر وآخر دخول | Done | PR 133: `POST /api/v1/admin/staff/reset` (MFA أو كلمة السر، خطوة أمان، سبب)، آخر دخول بتوقيت القاهرة؛ `test/admin-staff-reset.test.ts` |
| P6.8 حسابي: كلمة السر وMFA والرموز واللغة والمظهر | Done | PR 133: `POST /api/v1/admin/auth/passphrase`، حالة MFA، رموز جديدة، اللغة، المظهر؛ `test/staff-own-passphrase.test.ts` |
| P6-ترحيلات: ترحيل لكل ميزة يُعرض ويتوقف قبل الدمج | Done | المالك سمح بالدمج (2026-12-23). `0015_content_versions` و`0016_lead_notes`: جدول جديد فقط، لكل منهما down file واختبار، وفي DEPLOY.md |

### P7. المساعدة داخل الإدارة

| البند | الحالة | الدليل |
| --- | --- | --- |
| P7.1 زر "؟" على كل شاشة يفتح لوحة مساعدة قصيرة | Done | PR 133: `components/admin/ui/admin-help.tsx` + `lib/admin/help-copy.ts`؛ Esc يغلق؛ e2e "lead detail page" |
| P7.2 جولة من 5 خطوات عند أول دخول، بلغة الموظف، تُعرض مرة | Done | PR 133: 5 خطوات في `palette-copy.ts`، تُعرض مرة (تخزين محلي)، بلغة الموظف؛ `test/admin-help.test.ts` |
| P7.3 المساعدة داخل الإدارة فقط، لا صفحة عامة | Done | `test/admin-help.test.ts` يمنع استيراد نص المساعدة في أي صفحة عامة |

### تسليمات كل مرحلة

| البند | الحالة | الدليل |
| --- | --- | --- |
| تسليم P1: لقطات EN وAR، فاتح وداكن، 1280 و390 | Done | في مجلد مؤقت، ووصف PR 124 |
| تسليم P1: نتائج الاختبارات وقائمة القرارات | Done | PR 124 |
| تسليم P2 إلى P7 | Done | لقطات الإدارة EN/AR فاتح/داكن 390/1280 لكل الشاشات في `e2e/screenshots.spec.mjs` (artifact في CI)؛ نتائج الاختبارات والقرارات في PR 128 إلى 134 |
| الرد الأخير: جدول المراحل وأمر النشر | Done | الرد النهائي بعد دمج PR 133 |
