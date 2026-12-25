// P6: the list of editable page text. A key exists only when it is listed here and something in the
// site reads it. Safe in client code. Text only: no markup, no scripts. Links must be https on usamif.com
// (or one of its subdomains), or a path on this site.
import { products } from "@/data/products";
import { siteCopy } from "@/lib/copy";
import { RICH_SLUGS, richPages } from "@/lib/copy/rich";
import { cairoLocalToMs } from "./cairo-time";

export type Lang = "en" | "ar";
export const LANGS: Lang[] = ["en", "ar"];

export type FieldKind = "text" | "long" | "lines" | "url" | "datetime";
export type FieldDef = {
  name: string;
  kind: FieldKind;
  max: number;
  /** Must have text when the entry is saved. */
  required: boolean;
  /** One value for both languages (links, dates). The editor shows it once. */
  shared?: boolean;
  label: { en: string; ar: string };
};
export type ContentKeyDef = {
  key: string;
  label: { en: string; ar: string };
  group: "pages" | "announcement" | "products" | "switches";
  fields: FieldDef[];
  /** What the site shows when nothing is published. */
  builtIn: (locale: Lang) => Record<string, string>;
};
export type Values = Record<string, string>;

const f = (name: string, kind: FieldKind, max: number, en: string, ar: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, kind, max, required: true, label: { en, ar }, ...extra });

const HOME_FIELDS: FieldDef[] = [
  f("kicker", "text", 60, "Small line above the title", "السطر الصغير فوق العنوان"),
  f("line1", "text", 60, "Title, first part", "العنوان، الجزء الأول"),
  f("em", "text", 60, "Title, highlighted part", "العنوان، الجزء المميز"),
  f("line3", "text", 60, "Title, last part", "العنوان، الجزء الأخير"),
  f("intro", "long", 400, "Intro under the title", "المقدمة تحت العنوان"),
  f("describe", "text", 60, "Main button", "الزر الرئيسي"),
  f("seeEcosystem", "text", 60, "Second button", "الزر الثاني"),
];
const CONTACT_FIELDS: FieldDef[] = [
  f("title", "text", 120, "Page title", "عنوان الصفحة"),
  f("intro", "long", 400, "Intro", "المقدمة"),
];

export const MAINTENANCE_DEFAULT: Record<Lang, string> = {
  en: "The site is being updated. Some things may not work for a short time.",
  ar: "نقوم بتحديث الموقع. قد لا تعمل بعض الأشياء لفترة قصيرة.",
};
export const CONTACT_OFF_DEFAULT: Record<Lang, string> = {
  en: "The contact form is paused. Please try again later.",
  ar: "نموذج التواصل متوقف مؤقتًا. حاول مرة أخرى لاحقًا.",
};

const productKey = (id: string) => `product_${id}`;
export const PRODUCT_IDS = products.map((p) => p.id);

export const CONTENT_KEYS: ContentKeyDef[] = [
  {
    key: "home", group: "pages", label: { en: "Home page", ar: "الصفحة الرئيسية" }, fields: HOME_FIELDS,
    builtIn: (l) => { const h = siteCopy[l].home; return { kicker: h.kicker, line1: h.heading.line1, em: h.heading.em, line3: h.heading.line3, intro: h.intro, describe: h.describe, seeEcosystem: h.seeEcosystem }; },
  },
  {
    key: "contact", group: "pages", label: { en: "Contact page", ar: "صفحة التواصل" }, fields: CONTACT_FIELDS,
    builtIn: (l) => { const c = siteCopy[l].routes.contact; return { title: c.title, intro: c.intro }; },
  },
  // Inner pages: title, intro and the text of each part. A new line in a body makes a list item. Order and links stay in code.
  ...RICH_SLUGS.map((slug): ContentKeyDef => {
    const items = richPages[slug].flatMap((b) => b.items);
    return {
      key: `page_${slug}`, group: "pages", label: { en: `Page: ${siteCopy.en.routes[slug].label.toLowerCase()}`, ar: `صفحة: ${siteCopy.ar.routes[slug].label}` },
      fields: [
        ...CONTACT_FIELDS,
        ...items.flatMap((x) => [
          f(`${x.id}_title`, "text", 120, `Title: ${x.title[0]}`, `عنوان: ${x.title[1]}`),
          f(`${x.id}_body`, "long", 700, `Text: ${x.title[0]}`, `نص: ${x.title[1]}`),
        ]),
      ],
      builtIn: (l) => {
        const i = l === "ar" ? 1 : 0;
        const r = siteCopy[l].routes[slug];
        return { title: r.title, intro: r.intro, ...Object.fromEntries(items.flatMap((x) => [[`${x.id}_title`, x.title[i]], [`${x.id}_body`, x.body[i]]])) };
      },
    };
  }),
  {
    key: "announcement", group: "announcement", label: { en: "Announcement bar", ar: "شريط الإعلان" },
    fields: [
      f("text", "text", 200, "Announcement text", "نص الإعلان"),
      f("linkLabel", "text", 60, "Link text (optional)", "نص الرابط (اختياري)", { required: false }),
      f("linkUrl", "url", 300, "Link address (optional)", "عنوان الرابط (اختياري)", { required: false, shared: true }),
      f("startsAt", "datetime", 40, "Starts (optional, Cairo time)", "يبدأ (اختياري، بتوقيت القاهرة)", { required: false, shared: true }),
      f("endsAt", "datetime", 40, "Ends (optional, Cairo time)", "ينتهي (اختياري، بتوقيت القاهرة)", { required: false, shared: true }),
    ],
    builtIn: () => ({ text: "", linkLabel: "", linkUrl: "", startsAt: "", endsAt: "" }),
  },
  {
    key: "maintenance", group: "switches", label: { en: "Maintenance message", ar: "رسالة الصيانة" },
    fields: [f("message", "text", 300, "Message", "الرسالة")],
    builtIn: (l) => ({ message: MAINTENANCE_DEFAULT[l] }),
  },
  {
    key: "contact_off", group: "switches", label: { en: "Message when the contact form is off", ar: "رسالة عند إيقاف نموذج التواصل" },
    fields: [f("message", "text", 300, "Message", "الرسالة")],
    builtIn: (l) => ({ message: CONTACT_OFF_DEFAULT[l] }),
  },
  ...products.map((p): ContentKeyDef => ({
    key: productKey(p.id), group: "products", label: { en: p.name, ar: p.arabicName },
    fields: [
      f("description", "long", 300, "Description", "الوصف"),
      f("tags", "lines", 400, "Tags (one on each line, up to 6)", "الوسوم (وسم في كل سطر، حتى 6)"),
      f("siteUrl", "url", 200, "Product site link", "رابط موقع المنتج", { shared: true }),
      f("pricingUrl", "url", 200, "Pricing page link (optional)", "رابط صفحة الأسعار (اختياري)", { required: false, shared: true }),
    ],
    builtIn: (l) => ({
      description: l === "ar" ? p.arabicDescription : p.description,
      tags: (l === "ar" ? p.arabicFeatures : p.features).join("\n"),
      siteUrl: p.domain,
      pricingUrl: p.pricingUrl ?? "",
    }),
  })),
];

export function contentKeyDef(key: string): ContentKeyDef | null {
  return CONTENT_KEYS.find((k) => k.key === key) ?? null;
}

export { isUsamHttps } from "./links";
import { isUsamHttps } from "./links";

/** The announcement link may also be a path on this site. */
export function isSitePath(value: string): boolean {
  return /^\/[A-Za-z0-9\-._~/?=&%#]*$/.test(value) && !value.startsWith("//");
}

/** An error text, or null when the values are fine. Plain text only (no angle brackets). */
export function validateValues(def: ContentKeyDef, values: Values): string | null {
  for (const field of def.fields) {
    const v = (values[field.name] ?? "").trim();
    if (v.length > field.max) return `${field.label.en}: too long (${field.max} characters at most).`;
    if (/[<>]/.test(v)) return `${field.label.en}: plain text only.`;
    if (v === "") { if (field.required) return `${field.label.en}: this cannot be empty.`; continue; }
    if (field.kind === "url") {
      const okUrl = isUsamHttps(v) || (def.key === "announcement" && isSitePath(v));
      if (!okUrl) return `${field.label.en}: use an https link on usamif.com or one of its subdomains.`;
    }
    if (field.kind === "datetime" && cairoLocalToMs(v) === null) return `${field.label.en}: not a date.`;
    if (field.kind === "lines") {
      const lines = v.split("\n").map((s) => s.trim()).filter(Boolean);
      if (lines.length < 1 || lines.length > 6 || lines.some((s) => s.length > 40)) return `${field.label.en}: 1 to 6 tags, 40 characters each.`;
    }
  }
  const s = (values.startsAt ?? "").trim();
  const e = (values.endsAt ?? "").trim();
  if (s && e && (cairoLocalToMs(e) ?? 0) <= (cairoLocalToMs(s) ?? 0)) return "The end must be after the start.";
  if (def.key === "announcement" && (values.linkUrl ?? "").trim() && !(values.linkLabel ?? "").trim()) return "A link needs link text.";
  return null;
}

/** Keep only the listed fields, as trimmed strings. */
export function cleanValues(def: ContentKeyDef, values: Record<string, unknown>): Values {
  const out: Values = {};
  for (const field of def.fields) {
    const v = values[field.name];
    out[field.name] = typeof v === "string" ? v.trim() : "";
  }
  return out;
}
