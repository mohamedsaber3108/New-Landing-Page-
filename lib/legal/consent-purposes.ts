// LM-SHR-06: one list of the consent purposes this site records.
// Every consent event's "purpose" must be a key here, and every purpose
// points at the policy that explains it. The other USAM products can map
// their own purposes to these keys (docs/consent-purposes.md).
import { ENQUIRY_KINDS } from "@/db/schema";
import type { PolicyType } from "./policies";
import type { ConsentEventType } from "@/lib/api/consent";

export type ConsentPurpose = {
  key: string;
  eventTypes: readonly ConsentEventType[];
  policy: PolicyType;
  label: { en: string; ar: string };
};

const ENQUIRY_EVENTS = ["terms_acceptance", "privacy_acknowledgement", "privacy_notice_presented"] as const;

const ENQUIRY_LABELS: Record<(typeof ENQUIRY_KINDS)[number], { en: string; ar: string }> = {
  general: { en: "Answer a general enquiry", ar: "الرد على استفسار عام" },
  "product-help": { en: "Help with a product question", ar: "المساعدة في سؤال عن منتج" },
  partnership: { en: "Discuss a partnership proposal", ar: "مناقشة مقترح شراكة" },
  government: { en: "Discuss a government partnership", ar: "مناقشة شراكة مع جهة حكومية" },
  enterprise: { en: "Discuss an enterprise request", ar: "مناقشة طلب مؤسسة" },
  "plan-request": { en: "Answer a plan request", ar: "الرد على طلب باقة" },
  waitlist: { en: "Tell you when a product opens", ar: "إبلاغك عند افتتاح منتج" },
};

/** The purpose recorded with an enquiry's terms/privacy events. */
export function enquiryPurpose(kind: (typeof ENQUIRY_KINDS)[number]): string {
  return `${kind}_enquiry`;
}

export const CONSENT_PURPOSES: readonly ConsentPurpose[] = [
  ...ENQUIRY_KINDS.map((kind) => ({
    key: enquiryPurpose(kind),
    eventTypes: ENQUIRY_EVENTS,
    policy: "privacy" as PolicyType,
    label: ENQUIRY_LABELS[kind],
  })),
  {
    key: "marketing_updates",
    eventTypes: ["marketing_consent"],
    policy: "privacy",
    label: { en: "Send product news by email (only when you opt in)", ar: "إرسال أخبار المنتجات بالبريد (فقط إذا وافقت)" },
  },
  {
    key: "site_cookies",
    eventTypes: ["cookie_choice"],
    policy: "cookies",
    label: { en: "Remember your cookie choice", ar: "تذكّر اختيارك لملفات الارتباط" },
  },
];

export const CONSENT_PURPOSE_KEYS: ReadonlySet<string> = new Set(CONSENT_PURPOSES.map((p) => p.key));

export function isKnownConsentPurpose(key: string): boolean {
  return CONSENT_PURPOSE_KEYS.has(key);
}
