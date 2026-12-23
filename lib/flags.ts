// R14a: the fixed list of site switches. A switch exists only when it is listed
// here and something in the site reads it (no switch "for later"). Adding one
// is a reviewed code change. Safe in client code (no imports).

export type FlagKey = "pwa_install" | "announcement_banner" | "contact_form" | "maintenance";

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
};

export const FLAG_KEYS = Object.keys(FLAGS) as FlagKey[];

export function isFlagKey(key: string): key is FlagKey {
  return (FLAG_KEYS as string[]).includes(key);
}

/** Built-in defaults for every switch. */
export function defaultFlags(): Record<FlagKey, boolean> {
  return Object.fromEntries(FLAG_KEYS.map((k) => [k, FLAGS[k].default])) as Record<FlagKey, boolean>;
}
