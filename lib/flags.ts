// R14a: the fixed list of site switches. A switch exists only when it is listed
// here and something in the site reads it (no switch "for later"). Adding one
// is a reviewed code change. Safe in client code (no imports).

export type FlagKey = "pwa_install" | "announcement_banner" | "contact_form" | "maintenance" | "goal_finder" | "free_task" | "offer_check" | "price_my_work" | "finish_date" | "templates";

export type FlagDefinition = {
  /** Value used when no row is stored, or the store cannot be read. */
  default: boolean;
  label: { en: string; ar: string };
  help: { en: string; ar: string };
};

export const FLAGS: Record<FlagKey, FlagDefinition> = {
  pwa_install: {
    default: true,
    label: { en: "Install app button", ar: "زر تثبيت التطبيق" },
    help: {
      en: "The footer button that installs the site as an app (shown only where the browser can install it).",
      ar: "زر التذييل الذي يثبّت الموقع كتطبيق (يظهر فقط حيث يستطيع المتصفح تثبيته).",
    },
  },
  announcement_banner: {
    default: true,
    label: { en: "Announcement bar", ar: "شريط الإعلان" },
    help: {
      en: "The bar at the top of every public page. It shows only while an announcement is published and inside its dates.",
      ar: "الشريط أعلى كل صفحة عامة. يظهر فقط عند نشر إعلان وداخل تواريخه.",
    },
  },
  contact_form: {
    default: true,
    label: { en: "Contact form", ar: "نموذج التواصل" },
    help: {
      en: "When off, the Contact page shows a short message instead of the form.",
      ar: "عند الإيقاف تعرض صفحة التواصل رسالة قصيرة بدل النموذج.",
    },
  },
  maintenance: {
    default: false,
    label: { en: "Maintenance message", ar: "رسالة الصيانة" },
    help: {
      en: "When on, every public page shows the maintenance message at the top. The site keeps working.",
      ar: "عند التشغيل تعرض كل صفحة عامة رسالة الصيانة في أعلاها. يبقى الموقع يعمل.",
    },
  },
  goal_finder: { default: true, label: { en: "Goal finder", ar: "مكتشف الهدف" }, help: { en: "Free goal path", ar: "مسار هدف مجاني" } },
  free_task: { default: true, label: { en: "Free task", ar: "مهمة مجانية" }, help: { en: "Five-card task", ar: "مهمة من خمس بطاقات" } },
  offer_check: { default: true, label: { en: "Offer check", ar: "فحص العرض" }, help: { en: "Job offer safety check", ar: "فحص أمان عرض العمل" } },
  price_my_work: { default: true, label: { en: "Price my work", ar: "سعّر عملي" }, help: { en: "Work price math", ar: "حساب سعر العمل" } },
  finish_date: { default: true, label: { en: "Finish date", ar: "موعد الإنجاز" }, help: { en: "Finish date tool", ar: "أداة موعد الإنجاز" } },
  templates: { default: true, label: { en: "Templates", ar: "قوالب" }, help: { en: "Free work templates", ar: "قوالب عمل مجانية" } },
};

export const FLAG_KEYS = Object.keys(FLAGS) as FlagKey[];

export function isFlagKey(key: string): key is FlagKey {
  return (FLAG_KEYS as string[]).includes(key);
}

/** Built-in defaults for every switch. */
export function defaultFlags(): Record<FlagKey, boolean> {
  return Object.fromEntries(FLAG_KEYS.map((k) => [k, FLAGS[k].default])) as Record<FlagKey, boolean>;
}
