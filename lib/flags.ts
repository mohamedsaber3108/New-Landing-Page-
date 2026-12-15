// R14a: the fixed list of site switches. A switch exists only when it is listed
// here and something in the site reads it (no switch "for later"). Adding one
// is a reviewed code change. Safe in client code (no imports).

export type FlagKey = "pwa_install";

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
};

export const FLAG_KEYS = Object.keys(FLAGS) as FlagKey[];

export function isFlagKey(key: string): key is FlagKey {
  return (FLAG_KEYS as string[]).includes(key);
}

/** Built-in defaults for every switch. */
export function defaultFlags(): Record<FlagKey, boolean> {
  return Object.fromEntries(FLAG_KEYS.map((k) => [k, FLAGS[k].default])) as Record<FlagKey, boolean>;
}
