// P7.1: the short help behind the "?" button on every admin screen. Admin only: this text is never
// on a public page. English and Arabic, same keys (test/admin-help.test.ts).
import type { AdminLocale } from "./copy";
import type { AdminSection } from "./nav";

export type HelpCopy = { button: string; close: string; title: (screen: string) => string; points: Record<AdminSection, string[]> };

export const helpCopy: Record<AdminLocale, HelpCopy> = {
  en: {
    button: "Help for this screen", close: "Close help", title: (s) => `Help: ${s}`,
    points: {
      overview: ["“Needs your attention” lists what is waiting. Each number opens the list it counts.", "Trends compare the last 7 and 30 days with the period before.", "“My work” counts the leads assigned to you that are still open."],
      leads: ["Filter by status, type and assignee, then press Show.", "Search looks only in the leads already loaded.", "Open details to add notes, mention a colleague with @, and copy a reply template."],
      privacy: ["Check the person’s identity before you act on a request.", "Move a request only to the next allowed step.", "The answer is due within 30 days. Requests older than 20 days show on the Overview."],
      pages: ["Edit the home page, contact page and FAQ text here.", "Save a draft, check both languages in the preview, then a Super Admin publishes.", "History lets a Super Admin bring back an earlier version in one step."],
      announcements: ["One bar at the top of every public page.", "Both languages need text. The link and the dates are optional (Cairo time).", "It shows only while the “Announcement bar” switch is on."],
      products: ["Each product shows its site, account need, pricing page and last check.", "Open “Edit text and links” to change the description, tags and links as a draft.", "Links must be https on usamif.com or one of its subdomains."],
      plans: ["Change a price, a limit, a feature or a plan, then save the draft. Nothing is live until a Super Admin publishes.", "USD is fixed, Egypt has its own EGP price, and every other country converts from USD.", "A row shows on the site only when it is live and has a proof.", "The price of one named course is set in Education. Here you set the price of each level."],
      switches: ["A switch changes what visitors see within a minute.", "Every change asks for a reason and a fresh code from your app.", "The messages for maintenance and the closed contact form are edited below the switches."],
      feedback: ["How many readers said each page helped or not.", "Counts only. No names or messages are stored.", "Use it to find pages to improve."],
      policies: ["The privacy, terms and cookie texts.", "Edit a draft here; a Super Admin publishes it with a reason.", "Each publish keeps a version you can look back at."],
      consent: ["Counts of what visitors accepted or declined.", "Read only. Nothing here identifies a person."],
      staff: ["Invite a person with a one-time link. It works once, for 72 hours.", "Change a role, switch an account off, or reset two-step sign-in or the passphrase.", "You cannot change your own account here; use My account."],
      roles: ["What each role can see and do.", "Roles marked with the app must use two-step sign-in."],
      health: ["Whether the product sites, the database and the alert channel answer.", "Press Check again to read them now."],
      outbox: ["Alerts the site sends to your team.", "A failed alert can be sent again with Try sending again."],
      audit: ["Who did what, and when. Read only.", "Filter by action, result or person. Personal data is never written here."],
      account: ["Change your language, look and passphrase here.", "Make new backup codes if you used some.", "Show the quick tour again at any time."],
    },
  },
  ar: {
    button: "مساعدة لهذه الشاشة", close: "إغلاق المساعدة", title: (s) => `مساعدة: ${s}`,
    points: {
      overview: ["«يحتاج انتباهك» يعرض ما ينتظر. كل رقم يفتح القائمة التي يعدّها.", "الاتجاهات تقارن آخر 7 و30 يومًا بالمدة التي قبلها.", "«عملي» يعدّ العملاء المُسندين إليك وما زالوا مفتوحين."],
      leads: ["صفِّ حسب الحالة والنوع والمسؤول ثم اضغط «عرض».", "البحث يعمل فقط في العملاء المحمّلين.", "افتح التفاصيل لتضيف ملاحظات وتذكر زميلًا بـ @ وتنسخ قالب رد."],
      privacy: ["تحقق من هوية الشخص قبل أي إجراء.", "انقل الطلب فقط إلى الخطوة التالية المسموحة.", "الرد مطلوب خلال 30 يومًا. الطلبات الأقدم من 20 يومًا تظهر في النظرة العامة."],
      pages: ["عدّل نصوص الصفحة الرئيسية والتواصل والأسئلة الشائعة هنا.", "احفظ مسودة وراجع اللغتين في المعاينة، ثم ينشرها المدير العام.", "السجل يتيح للمدير العام إرجاع نسخة سابقة بخطوة واحدة."],
      announcements: ["شريط واحد أعلى كل صفحة عامة.", "اللغتان تحتاجان نصًا. الرابط والتواريخ اختيارية (بتوقيت القاهرة).", "يظهر فقط عندما يكون مفتاح «شريط الإعلان» مشغّلًا."],
      products: ["كل منتج يعرض موقعه والحاجة إلى حساب وصفحة الأسعار وآخر فحص.", "افتح «تعديل النص والروابط» لتغيير الوصف والوسوم والروابط كمسودة.", "الروابط يجب أن تكون https على usamif.com أو أحد نطاقاته الفرعية."],
      plans: ["غيّر سعرًا أو حدًا أو ميزة أو باقة ثم احفظ المسودة. لا شيء يظهر حتى ينشر المدير العام.", "سعر الدولار ثابت، ولمصر سعر بالجنيه، وكل دولة أخرى تُحوَّل من الدولار.", "لا يظهر البند في الموقع إلا بعد تأكيده وإضافة الدليل.", "سعر كل كورس باسمه يُحدد في موقع التعليم. هنا تحدد سعر كل مستوى."],
      switches: ["المفتاح يغيّر ما يراه الزوار خلال دقيقة.", "كل تغيير يطلب سببًا ورمزًا جديدًا من تطبيقك.", "رسائل الصيانة وإيقاف نموذج التواصل تُعدّل أسفل المفاتيح."],
      feedback: ["كم قارئًا قال إن كل صفحة أفادته أو لم تفده.", "أعداد فقط. لا تُحفظ أسماء ولا رسائل.", "استخدمها لتعرف الصفحات التي تحتاج تحسينًا."],
      policies: ["نصوص الخصوصية والشروط وملفات الارتباط.", "حرّر مسودة هنا، وينشرها المدير العام مع سبب.", "كل نشر يحفظ نسخة يمكنك الرجوع إليها."],
      consent: ["أعداد ما قبله الزوار أو رفضوه.", "للقراءة فقط. لا شيء هنا يحدد شخصًا."],
      staff: ["ادعُ شخصًا برابط لمرة واحدة يعمل خلال 72 ساعة.", "غيّر الدور، أو أوقف الحساب، أو أعد ضبط التحقق بخطوتين أو كلمة المرور.", "لا يمكنك تغيير حسابك هنا؛ استخدم «حسابي»."],
      roles: ["ما يراه كل دور وما يستطيع فعله.", "الأدوار المعلَّمة يجب أن تستخدم التحقق بخطوتين."],
      health: ["هل تجيب مواقع المنتجات وقاعدة البيانات وقناة التنبيهات.", "اضغط «افحص مجددًا» لقراءتها الآن."],
      outbox: ["التنبيهات التي يرسلها الموقع إلى فريقك.", "التنبيه الفاشل يمكن إرساله مجددًا."],
      audit: ["من فعل ماذا ومتى. للقراءة فقط.", "صفِّ حسب الإجراء أو النتيجة أو الشخص. لا تُكتب هنا بيانات شخصية."],
      account: ["غيّر لغتك ومظهرك وكلمة مرورك هنا.", "أنشئ رموزًا احتياطية جديدة إن استخدمت بعضها.", "اعرض الجولة السريعة مرة أخرى في أي وقت."],
    },
  },
};
