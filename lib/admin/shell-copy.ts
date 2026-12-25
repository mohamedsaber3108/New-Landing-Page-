// Admin shell copy (redesign P1): side bar groups, one name and one plain sentence per screen,
// top bar words and the Roles screen. English and Arabic with the same keys (test/admin-layout.test.ts).
import type { AdminGroup, AdminSection } from "./nav";
import type { AdminLocale } from "./copy";

export type ShellCopy = {
  groups: Record<AdminGroup, string>;
  sections: Record<AdminSection, { name: string; about: string }>;
  navLabel: string;
  menu: string;
  closeMenu: string;
  skip: string;
  home: string;
  signedInAs: string;
  switchTo: string;
  roles: { intro: string; canLabel: string; mfa: string; nothing: string };
  account: {
    intro: string; theme: string; themeSystem: string; themeLight: string; themeDark: string;
    language: string; mfa: string; mfaOn: string; mfaOff: string;
    passTitle: string; passCurrent: string; passNew: string; passHint: string; passSave: string; passSaving: string;
    passDone: string; passWrong: string; passWeak: string; passFailed: string;
  };
  /** Said once by the page when it opens a section from the address or the menu. */
  openedTitle: (section: string) => string;
  breadcrumbLabel: string;
  /** P1.5: the main action of each screen, at the inline-end of the page header. */
  mainAction: Record<AdminSection, string>;
  /** Each language named in its own words (same in both copies). */
  languageNames: { ar: string; en: string };
};

export const shellCopy: Record<AdminLocale, ShellCopy> = {
  en: {
    groups: { home: "Home", inbox: "Inbox", website: "Website", legal: "Legal", team: "Team", system: "System", me: "Me" },
    sections: {
      overview: { name: "Overview", about: "What needs attention today across leads, privacy requests, the email queue and the product sites." },
      leads: { name: "Leads", about: "Messages sent from the contact and enterprise forms on usamif.com. Assign, answer and close them here." },
      privacy: { name: "Privacy requests", about: "Requests from visitors about their personal data. Work through each one and record the answer here." },
      pages: { name: "Pages and text", about: "The text on the home, contact and FAQ pages of usamif.com. Save a draft, check it in English and Arabic, then publish it." },
      announcements: { name: "Announcements", about: "One bar at the top of every page of usamif.com, in English and Arabic, with an optional link and dates." },
      products: { name: "Products", about: "The USAM products shown on usamif.com. Edit their description, tags and links as a draft, then publish." },
      plans: { name: "Plans and prices", about: "Every plan, price, limit and feature shown on usamif.com. Change them as a draft; a Super Admin publishes." },
      switches: { name: "Site switches", about: "On and off switches that change what visitors see on usamif.com, and the messages they show." },
      feedback: { name: "Page feedback", about: "How many readers said a page was helpful or not. Read only." },
      policies: { name: "Policies", about: "The privacy, terms and cookie texts shown on usamif.com. Edit a draft here; a Super Admin publishes it." },
      consent: { name: "Consent records", about: "Counts of what visitors accepted or declined on usamif.com. Read only." },
      staff: { name: "Staff", about: "The people who can sign in to this area. Invite them, change their role and switch accounts off." },
      roles: { name: "Roles", about: "What each role can see and do in this area. Read only." },
      health: { name: "Status and health", about: "Whether the product sites, the database and the alert channel are working." },
      outbox: { name: "Email queue", about: "Alerts the site sends to your team about new leads. See which were sent or failed, and try failed ones again." },
      audit: { name: "Activity log", about: "Who did what in this area, and when. Read only." },
      account: { name: "My account", about: "Your sign-in details, backup codes, language and sign out." },
    },
    navLabel: "Admin menu",
    menu: "Menu",
    closeMenu: "Close menu",
    skip: "Skip to content",
    home: "Home",
    signedInAs: "Signed in as",
    switchTo: "العربية",
    roles: {
      intro: "Each person has one role. The role decides which screens they see and what they can change. Sensitive actions also ask for a fresh code from the authenticator app.",
      canLabel: "Can do",
      mfa: "Must use the authenticator app.",
      nothing: "Nothing else.",
    },
    account: {
      intro: "Your account on this device and every other device.", theme: "Appearance", themeSystem: "Follow my device", themeLight: "Light", themeDark: "Dark",
      language: "Language", mfa: "Two-step sign-in", mfaOn: "On. Codes come from your authenticator app.", mfaOff: "Not set up yet.",
      passTitle: "Change passphrase", passCurrent: "Current passphrase", passNew: "New passphrase", passHint: "At least 14 characters. A few unrelated words work well.",
      passSave: "Change passphrase", passSaving: "Changing…", passDone: "Passphrase changed. Your other devices are signed out.",
      passWrong: "The current passphrase is not correct.", passWeak: "The new passphrase is not accepted. Use a longer one that is different from the old one.", passFailed: "The passphrase could not be changed. Try again.",
    },
    openedTitle: (s) => `${s} | USAM admin`,
    breadcrumbLabel: "You are here",
    mainAction: {
      overview: "Refresh", leads: "Search leads", privacy: "Filter requests",
      pages: "Edit the text", announcements: "Edit the announcement", products: "Refresh", plans: "Refresh",
      switches: "Refresh", feedback: "Refresh", policies: "Refresh",
      consent: "Refresh", staff: "Invite a person", roles: "Refresh",
      health: "Check again", outbox: "Refresh", audit: "Refresh",
      account: "Change passphrase",
    },
    languageNames: { ar: "العربية", en: "English" },
  },
  ar: {
    groups: { home: "الرئيسية", inbox: "الوارد", website: "الموقع", legal: "القانونية", team: "الفريق", system: "النظام", me: "حسابي" },
    sections: {
      overview: { name: "نظرة عامة", about: "ما يحتاج انتباهك اليوم في الطلبات الواردة وطلبات الخصوصية وقائمة البريد ومواقع المنتجات." },
      leads: { name: "العملاء المحتملون", about: "الرسائل المرسلة من نماذج التواصل والمؤسسات في usamif.com. أسندها وردّ عليها وأغلقها من هنا." },
      privacy: { name: "طلبات الخصوصية", about: "طلبات الزوار بشأن بياناتهم الشخصية. تابع كل طلب وسجّل الإجابة هنا." },
      pages: { name: "الصفحات والنصوص", about: "نصوص الصفحة الرئيسية والتواصل والأسئلة الشائعة في usamif.com. احفظ مسودة وراجعها بالإنجليزية والعربية ثم انشرها." },
      announcements: { name: "الإعلانات", about: "شريط واحد أعلى كل صفحة في usamif.com، بالإنجليزية والعربية، مع رابط وتواريخ اختيارية." },
      products: { name: "المنتجات", about: "منتجات يوزام المعروضة في usamif.com. عدّل الوصف والوسوم والروابط كمسودة ثم انشر." },
      plans: { name: "الباقات والأسعار", about: "كل باقة وسعر وحد وميزة تظهر في usamif.com. غيّرها كمسودة، وينشرها المدير العام." },
      switches: { name: "مفاتيح الموقع", about: "مفاتيح تشغيل وإيقاف تغيّر ما يراه الزوار في usamif.com، والرسائل التي تعرضها." },
      feedback: { name: "تقييم الصفحات", about: "عدد القرّاء الذين قالوا إن الصفحة مفيدة أو غير مفيدة. للقراءة فقط." },
      policies: { name: "السياسات", about: "نصوص الخصوصية والشروط وملفات الارتباط المعروضة في usamif.com. حرّر المسودة هنا، ويقوم المدير العام بنشرها." },
      consent: { name: "سجلات الموافقة", about: "أعداد ما وافق عليه الزوار أو رفضوه في usamif.com. للقراءة فقط." },
      staff: { name: "الموظفون", about: "الأشخاص الذين يمكنهم الدخول إلى هذه المنطقة. ادعُهم وغيّر أدوارهم وأوقف حساباتهم." },
      roles: { name: "الأدوار", about: "ما يراه كل دور وما يستطيع فعله في هذه المنطقة. للقراءة فقط." },
      health: { name: "الحالة والصحة", about: "هل تعمل مواقع المنتجات وقاعدة البيانات وقناة التنبيهات." },
      outbox: { name: "قائمة البريد", about: "التنبيهات التي يرسلها الموقع إلى فريقك عن العملاء الجدد. اعرف ما أُرسل وما فشل، وأعد محاولة ما فشل." },
      audit: { name: "سجل النشاط", about: "من فعل ماذا في هذه المنطقة ومتى. للقراءة فقط." },
      account: { name: "حسابي", about: "بيانات دخولك ورموزك الاحتياطية ولغتك وتسجيل الخروج." },
    },
    navLabel: "قائمة الإدارة",
    menu: "القائمة",
    closeMenu: "إغلاق القائمة",
    skip: "تخطَّ إلى المحتوى",
    home: "الرئيسية",
    signedInAs: "دخلت باسم",
    switchTo: "English",
    roles: {
      intro: "لكل شخص دور واحد. يحدد الدور الشاشات التي يراها وما يستطيع تغييره. الإجراءات الحساسة تطلب أيضًا رمزًا جديدًا من تطبيق المصادقة.",
      canLabel: "يستطيع",
      mfa: "يجب أن يستخدم تطبيق المصادقة.",
      nothing: "لا شيء غير ذلك.",
    },
    account: {
      intro: "حسابك على هذا الجهاز وعلى كل جهاز آخر.", theme: "المظهر", themeSystem: "حسب جهازي", themeLight: "فاتح", themeDark: "داكن",
      language: "اللغة", mfa: "التحقق بخطوتين", mfaOn: "مفعّل. الرموز تأتي من تطبيق المصادقة.", mfaOff: "لم يُعدّ بعد.",
      passTitle: "تغيير كلمة المرور", passCurrent: "كلمة المرور الحالية", passNew: "كلمة المرور الجديدة", passHint: "14 حرفًا على الأقل. بضع كلمات لا علاقة بينها تصلح جيدًا.",
      passSave: "تغيير كلمة المرور", passSaving: "جارٍ التغيير…", passDone: "تم تغيير كلمة المرور. خرجت أجهزتك الأخرى.",
      passWrong: "كلمة المرور الحالية غير صحيحة.", passWeak: "كلمة المرور الجديدة غير مقبولة. استخدم كلمة أطول ومختلفة عن القديمة.", passFailed: "تعذّر تغيير كلمة المرور. حاول مرة أخرى.",
    },
    openedTitle: (s) => `${s} | إدارة يوزام`,
    breadcrumbLabel: "أنت هنا",
    mainAction: {
      overview: "تحديث", leads: "ابحث في العملاء", privacy: "تصفية الطلبات",
      pages: "تعديل النص", announcements: "تعديل الإعلان", products: "تحديث", plans: "تحديث",
      switches: "تحديث", feedback: "تحديث", policies: "تحديث",
      consent: "تحديث", staff: "دعوة شخص", roles: "تحديث",
      health: "افحص مجددًا", outbox: "تحديث", audit: "تحديث",
      account: "تغيير كلمة المرور",
    },
    languageNames: { ar: "العربية", en: "English" },
  },
};
