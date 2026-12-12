// USAM Master — central legal policy source of truth.
//
// SCOPE: this models the Master website only (usamif.com), a bilingual
// discovery / enquiry portal that does NOT sell products or take payment.
// Payment, course, recruitment and marketplace terms belong to the selling
// platforms (Education, Career, Freelancing, Kids) and are linked, not copied.
//
// HONESTY RULES baked into this model:
//  - The public text states only verified facts. It contains NO internal review
//    markers and NO placeholders — every sentence reads correctly as-is. Facts
//    the owner has not yet supplied (e.g. the registered legal entity name) are
//    simply omitted via empty fields in RESPONSIBLE_CONTACT, never invented and
//    never shown as a bracketed token.
//  - `approval` tracks the internal review/version lifecycle for the admin
//    workflow and acceptance gating. It is NOT rendered as a public "draft"
//    badge; the public pages show the policy content itself. Flipping a policy
//    to "published" (which can require Terms acceptance) stays a deliberate
//    admin action — nothing here hard-codes it.
//  - EN and AR variants of one policy share a single version string so the two
//    languages always represent the same release.
//
// The admin policy-version store (db) can OVERRIDE any field at runtime; this
// module is the built-in baseline/default and the fallback when no published
// override exists.

import { SITE_CONTACT } from "@/lib/site-contact";

export type Locale = "en" | "ar";

/** Lifecycle of a policy release (mirrors the admin workflow + ref 02 §6). */
export type Approval = "draft" | "in_review" | "published" | "retired";

/** Which audiences a policy section is most relevant to. */
export type Audience = "all" | "individuals" | "enterprises" | "government" | "kids";

/** A single policy document type the Master hosts. */
export type PolicyType =
  | "privacy"
  | "terms"
  | "cookies"
  | "refunds"
  | "payments"
  | "ai-use"
  | "privacy-requests";

export type PolicySection = {
  /** Stable anchor id (kebab-case) for deep links within the page. */
  id: string;
  en: { heading: string; body: string[] };
  ar: { heading: string; body: string[] };
  /**
   * Legacy flag retained for type/back-compat only. No baseline section sets it
   * anymore: all sections now hold finished, user-facing content. The public
   * renderer no longer shows any "being finalized"/draft treatment. Kept
   * optional so stored admin overrides that still include the key won't break.
   */
  pending?: boolean;
};

export type Policy = {
  type: PolicyType;
  /** Public route for this policy page. */
  path: string;
  /** Shared release version across both languages (ref 02 §35). */
  version: string;
  /**
   * Effective date (ISO) once published, else null. A draft has no effective
   * date — publishing is an explicit human action, not a side effect of code.
   */
  effectiveAt: string | null;
  /** Last content revision date (ISO), for "last updated" display. */
  updatedAt: string;
  approval: Approval;
  title: { en: string; ar: string };
  /** One-line scope statement shown under the title. */
  scope: { en: string; ar: string };
  /** Which USAM surfaces this policy governs. */
  appliesTo: { en: string; ar: string };
  audience: Audience;
  sections: PolicySection[];
};

// ---------------------------------------------------------------------------
// Shared operator contact + entity facts (never invented).
// ---------------------------------------------------------------------------

// Operator identity exposed to the public. Only the verified trading name is
// stated; registered name/address/registration number/privacy email are the
// facts the owner must supply before they can appear. They are EMPTY by default
// — never placeholders — and the policy wording is written so that it reads
// correctly whether or not they are filled in (no "[FOR REVIEW]" ever reaches
// the page, and nothing is invented). When a value is supplied here, the
// corresponding sentence includes it automatically.
export const RESPONSIBLE_CONTACT = {
  operatorDisplayName: "USAM",
  // Fill these in from the company's registration documents when available.
  // Empty string = omit from the public wording (do NOT invent).
  legalEntity: "" as string,
  legalEntityAr: "" as string,
  address: "" as string,
  addressAr: "" as string,
  registrationNumber: "" as string,
  // Official contact email (shared with the footer/Contact page via
  // lib/site-contact). It is described as USAM's contact email — not as a
  // dedicated, separately staffed privacy mailbox.
  privacyEmail: SITE_CONTACT.email as string,
  contactLabel: "USAM",
} as const;

// Shared, accurate sentences about how to reach USAM (EN+AR). Built once so the
// address and email are identical in every policy.
const CONTACT_DETAILS: { en: string; ar: string } = {
  en: `Email: ${SITE_CONTACT.email}. Address: ${SITE_CONTACT.address.en}.`,
  ar: `البريد الإلكتروني: ${SITE_CONTACT.email}. العنوان: ${SITE_CONTACT.address.ar}.`,
};

// Build the operator-identity sentence from whatever verified facts exist. With
// no registered name supplied it reads with the trading name only — a true,
// complete sentence, not a placeholder. When the registered name (and
// optionally address / registration number) are provided above, they are woven
// in automatically. Nothing is invented.
const OPERATOR_SENTENCE: { en: string; ar: string } = (() => {
  const c = RESPONSIBLE_CONTACT;
  if (c.legalEntity) {
    const reg = c.registrationNumber ? ` (commercial registration ${c.registrationNumber})` : "";
    const addr = c.address ? `, registered at ${c.address}` : "";
    const regAr = c.registrationNumber ? ` (سجل تجاري رقم ${c.registrationNumber})` : "";
    const addrAr = c.addressAr ? `، ومقرّها ${c.addressAr}` : "";
    return {
      en: `This website (usamif.com) is operated by ${c.legalEntity}${addr}${reg}, trading as "USAM".`,
      ar: `يُشغّل هذا الموقع (usamif.com) ${c.legalEntityAr}${addrAr}${regAr}، ويعمل تحت اسم «يوزام».`,
    };
  }
  return {
    en: 'This website (usamif.com) is the USAM Master site, operated under the "USAM" brand. It is a discovery and enquiry portal for the USAM ecosystem.',
    ar: "هذا الموقع (usamif.com) هو موقع يوزام الرئيسي، ويُدار تحت علامة «يوزام». وهو بوابة للتعريف بمنظومة يوزام واستقبال الاستفسارات.",
  };
})();

// Privacy-contact sentence. If a monitored privacy email is published, it is
// named; otherwise users are directed to the Privacy Requests form, which is
// the verified working channel. Either way the sentence is accurate.
const PRIVACY_CONTACT_SENTENCE: { en: string; ar: string } = RESPONSIBLE_CONTACT.privacyEmail
  ? {
      en: `For privacy matters, contact ${RESPONSIBLE_CONTACT.contactLabel} at ${RESPONSIBLE_CONTACT.privacyEmail} (${SITE_CONTACT.address.en}), or use the Privacy Requests page for questions and data requests.`,
      ar: `لمسائل الخصوصية، تواصل مع ${RESPONSIBLE_CONTACT.contactLabel === "USAM" ? "يوزام" : RESPONSIBLE_CONTACT.contactLabel} عبر ${RESPONSIBLE_CONTACT.privacyEmail} (${SITE_CONTACT.address.ar})، أو استخدم صفحة طلبات الخصوصية للأسئلة وطلبات البيانات.`,
    }
  : {
      en: "For privacy matters, use the Privacy Requests page on this website — it is the direct channel for questions and data requests about information this site holds.",
      ar: "لمسائل الخصوصية، استخدم صفحة طلبات الخصوصية على هذا الموقع — فهي القناة المباشرة للأسئلة وطلبات البيانات المتعلقة بالمعلومات التي يحتفظ بها هذا الموقع.",
    };

/** The selling platforms the Master routes to (payment/accounts live there). */
export const PLATFORMS = [
  { id: "education", label: { en: "USAM Education", ar: "يوزام للتعليم" }, url: "https://edu.usamif.com" },
  { id: "career", label: { en: "USAM Career", ar: "يوزام للمسار المهني" }, url: "https://jobs.usamif.com" },
  { id: "freelancing", label: { en: "USAM Freelancing", ar: "يوزام للعمل الحر" }, url: "https://freelancing-platform.usamif.com" },
  { id: "kids", label: { en: "USAM Kids", ar: "يوزام للأطفال" }, url: "https://kids.usamif.com" },
] as const;

/** Base/default currency for USAM-owned pricing (instruction §5). */
export const BASE_CURRENCY = "EGP" as const;

// ---------------------------------------------------------------------------
// Applicable legal frameworks (VERIFIED from official-source review; see the
// gap report for citations). These are stated as "frameworks we align the
// architecture to", not a compliance claim.
// ---------------------------------------------------------------------------

export const LEGAL_FRAMEWORKS = [
  {
    jurisdiction: { en: "Egypt", ar: "مصر" },
    law: {
      en: "Personal Data Protection Law No. 151 of 2020 and its Executive Regulations (Minister of Communications and Information Technology Decree No. 816 of 2025).",
      ar: "قانون حماية البيانات الشخصية رقم 151 لسنة 2020 ولائحته التنفيذية (قرار وزير الاتصالات وتكنولوجيا المعلومات رقم 816 لسنة 2025).",
    },
    note: {
      en: "Full-compliance date for in-scope organizations: 31 October 2026. Supervised by the Egyptian Personal Data Protection Centre (PDPC).",
      ar: "موعد الامتثال الكامل للجهات الخاضعة: 31 أكتوبر 2026. يشرف عليه مركز حماية البيانات الشخصية المصري.",
    },
  },
  {
    jurisdiction: { en: "Saudi Arabia", ar: "المملكة العربية السعودية" },
    law: {
      en: "Personal Data Protection Law (Royal Decree M/19, amended by M/148) and its Implementing Regulations.",
      ar: "نظام حماية البيانات الشخصية (المرسوم الملكي م/19 المعدّل بالمرسوم م/148) ولائحته التنفيذية.",
    },
    note: {
      en: "Fully enforceable since 14 September 2024. Competent authority: SDAIA.",
      ar: "نافذ بالكامل منذ 14 سبتمبر 2024. الجهة المختصة: الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا).",
    },
  },
] as const;

// Keep a single global release version for the built-in baseline. Bumping this
// (and the admin re-publishing) is what re-points consent evidence to a new
// release.
export const BASELINE_VERSION = "2026-02-draft-1";

// All built-in baselines ship as drafts: the text is provisional and must be
// reviewed/published by a human before it is binding. The admin store can
// publish an approved version that overrides this.
const DRAFT: Approval = "draft";
const noEffectiveDate = null;

// Honest, INDEPENDENT per-policy revision metadata.
//
// Each date below is the real date that policy's own content block was last
// materially revised, established from this file's git history by tracking each
// `const <policy>: Policy = { … }` block individually (git log -L on the block
// range) — not a single file-level timestamp and not an auto-updating "today".
// A shared constant would wrongly imply every policy changed whenever any one
// did; these dates are each backed by a specific commit (or this change set).
//
// Provenance (verified via `git log -L '/^const <name>: Policy/,/^};/'`):
//   27b728a  2026-10-14  all seven policies created.
//   784a278  2026-10-15  privacy, terms, refunds, payments, ai-use,
//                        privacy-requests — single-marker review tokens +
//                        expanded processing inventory (privacy).
//   cd669ac  2026-10-15  privacy — verified email-provider fact.
//   561044f  2026-10-15  privacy, privacy-requests — tightened claims.
//   ee321f5  2026-10-15  privacy — split lawful-basis into a pending section.
//   (this change set) 2026-10-16  privacy — International transfers section;
//                        refunds — corrected routing promise; payments —
//                        user-facing security/price wording.
//
// When a policy's wording materially changes, bump ONLY that policy's entry to
// the real date of the change. A published release additionally carries its own
// effective date set by the admin workflow at publish time.
const REVISIONS: Record<PolicyType, string> = {
  // 2026-11-08: official contact address + email added (privacy, terms,
  // refunds, payments incl. a payment-questions section, privacy-requests).
  privacy: "2026-11-08",
  terms: "2026-11-08",
  // 2026-11-27: cookies — usam-locale is now also a first-party cookie.
  cookies: "2026-11-27",
  refunds: "2026-11-08",
  payments: "2026-11-08",
  "ai-use": "2026-10-15",
  "privacy-requests": "2026-11-08",
};

// ---------------------------------------------------------------------------
// Policy documents (built-in baseline, DRAFT). English + Arabic are authored
// in parallel (not machine-translated) and share one version.
// ---------------------------------------------------------------------------

const privacy: Policy = {
  type: "privacy",
  path: "/privacy",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS.privacy,
  approval: DRAFT,
  title: { en: "Privacy Policy", ar: "سياسة الخصوصية" },
  scope: {
    en: "How the USAM Master website (usamif.com) handles information. The learning, career, freelancing and kids platforms publish their own privacy notices.",
    ar: "كيف يتعامل موقع يوزام الرئيسي (usamif.com) مع المعلومات. تنشر منصات التعليم والمسار المهني والعمل الحر والأطفال إشعارات خصوصية خاصة بها.",
  },
  appliesTo: {
    en: "usamif.com (the Master discovery and enquiry website).",
    ar: "موقع usamif.com (موقع الاكتشاف والاستفسار الرئيسي).",
  },
  audience: "all",
  sections: [
    {
      id: "who-we-are",
      en: {
        heading: "Who is responsible",
        body: [
          OPERATOR_SENTENCE.en,
          PRIVACY_CONTACT_SENTENCE.en,
          "The Master website helps you discover the right USAM platform and send enquiries. Separate teams may operate individual platforms; each platform's own privacy notice governs the data you share there.",
        ],
      },
      ar: {
        heading: "من المسؤول",
        body: [
          OPERATOR_SENTENCE.ar,
          PRIVACY_CONTACT_SENTENCE.ar,
          "يساعدك الموقع الرئيسي على اكتشاف المنصة المناسبة وإرسال الاستفسارات. وقد تُشغّل المنصات المختلفة جهات مستقلة؛ ويحكم إشعار الخصوصية الخاص بكل منصة البيانات التي تشاركها هناك.",
        ],
      },
    },
    {
      id: "what-we-collect",
      en: {
        heading: "What this website collects",
        body: [
          "Enquiry data: when you submit the contact, enterprise or government form, we store the name, email, optional organization, your message, the enquiry type, your chosen language, and any structured fields you complete (role, phone, country, timeline, participant range, budget range, beneficiaries). If you reached this site signed in through ChatGPT, a signed-in account identifier may be stored with your enquiry; otherwise it is recorded as anonymous.",
          "Privacy-request data: if you submit a privacy request, we store your name, email, request type, any reference you give us, your message, and the workflow status (including whether identity has been verified) so we can handle and evidence the request.",
          "Consent and acceptance records: when Terms acceptance, a privacy-notice presentation, a marketing choice, or a cookie choice occurs, we record that event with its policy version, purpose, timestamp and language, to show what happened and when.",
          "Helpfulness feedback: if you rate a page or FAQ as helpful or not, we store only that rating and the content id — no free text and nothing that identifies you.",
          "Guide signals: when you use the Ask USAM guide, we store only the resolved destination intent and language — never the words you typed.",
          "Preferences: your language and light/dark theme choices are stored in your browser (local storage), on your device, not on our servers.",
          "Operational records: your submissions are held in our database, and a queued internal notification record is created for each (containing a reference, not your message body). Our web server keeps standard access and error logs in the default format — including the visitor's IP address, date and time, the request line, response status, bytes sent, referrer and browser user-agent — rotated daily and retained for about 14 days before deletion.",
          "We do not run advertising trackers or third-party analytics on this website. See the [[Cookie Policy|cookies]] for the full inventory.",
        ],
      },
      ar: {
        heading: "ما يجمعه هذا الموقع",
        body: [
          "بيانات الاستفسار: عند إرسال نموذج التواصل أو المؤسسات أو الجهات الحكومية، نحفظ الاسم والبريد الإلكتروني واسم المؤسسة (اختياري) ورسالتك ونوع الاستفسار ولغتك المختارة وأي حقول منظّمة تكملها (الدور، الهاتف، الدولة، الإطار الزمني، نطاق المشاركين، نطاق الميزانية، الفئات المستفيدة). وإذا وصلت إلى الموقع مسجّلًا الدخول عبر ChatGPT، فقد يُحفظ معرّف حساب مع استفسارك؛ وإلا فيُسجَّل كمجهول.",
          "بيانات طلب الخصوصية: عند تقديم طلب خصوصية، نحفظ اسمك وبريدك ونوع الطلب وأي رقم مرجعي تزوّدنا به ورسالتك وحالة سير العمل (بما في ذلك ما إذا تم التحقق من الهوية) لمعالجة الطلب وإثباته.",
          "سجلات الموافقة والقبول: عند حدوث قبول للشروط أو عرض لإشعار الخصوصية أو اختيار تسويقي أو اختيار لملفات الارتباط، نسجّل ذلك الحدث مع إصدار السياسة والغرض والوقت واللغة؛ لإثبات ما حدث ومتى.",
          "تقييم الفائدة: إذا قيّمت صفحة أو سؤالًا شائعًا بأنه مفيد أو غير مفيد، فإننا نحفظ التقييم ومعرّف المحتوى فقط — دون أي نص حر ودون ما يحدد هويتك.",
          "إشارات الدليل: عند استخدام دليل «اسأل يوزام»، نحفظ فقط الوجهة المقصودة واللغة — ولا نحفظ ما كتبته أبدًا.",
          "التفضيلات: تُحفظ لغتك واختيارك للوضع الفاتح/الداكن في متصفحك (التخزين المحلي) على جهازك، لا على خوادمنا.",
          "السجلات التشغيلية: تُحفظ طلباتك في قاعدة بياناتنا، ويُنشأ سجل إشعار داخلي في قائمة انتظار لكل منها (يحتوي على رقم مرجعي لا على نص رسالتك). ويحتفظ خادم الويب لدينا بسجلات وصول وأخطاء معتادة بالصيغة الافتراضية — تشمل عنوان IP للزائر والتاريخ والوقت وسطر الطلب وحالة الاستجابة وحجم البيانات والمُحيل ومتصفح المستخدم — تُدوَّر يوميًا وتُحفظ نحو 14 يومًا قبل حذفها.",
          "لا نشغّل أدوات تتبّع إعلانية ولا تحليلات من أطراف ثالثة على هذا الموقع. راجع [[سياسة ملفات الارتباط|cookies]] للاطّلاع على الجرد الكامل.",
        ],
      },
    },
    {
      id: "why-and-basis",
      en: {
        heading: "Why we use it",
        body: [
          "We use this information to respond to your enquiry and route it to the correct USAM team; to receive and handle privacy requests; to remember your language and theme; to keep an auditable record of the choices you make here; to understand, in aggregate, where visitors want to go; and to operate and secure the website.",
          "We do not treat acknowledging this notice as blanket consent for unrelated processing.",
        ],
      },
      ar: {
        heading: "لماذا نستخدمها",
        body: [
          "نستخدم هذه المعلومات للرد على استفسارك وتوجيهه إلى فريق يوزام المناسب؛ ولاستلام طلبات الخصوصية ومعالجتها؛ ولتذكّر لغتك ومظهرك؛ وللاحتفاظ بسجل قابل للمراجعة لاختياراتك هنا؛ ولفهم وجهة الزوّار بشكل إجمالي؛ ولتشغيل الموقع وتأمينه.",
          "ولا نعتبر الإقرار بهذا الإشعار موافقةً شاملةً على معالجات غير ذات صلة.",
        ],
      },
    },
    {
      id: "legal-basis",
      en: {
        heading: "How we limit our use of your information",
        body: [
          "We only use the information described above for the purposes listed above. We do not sell your personal information, and we do not use it for unrelated purposes or share it with advertisers.",
          "Where your consent is the basis for something optional (for example a marketing choice or an optional cookie), that choice is separate, is off until you opt in, and can be withdrawn at any time. For everything else, we limit ourselves to what is necessary to answer your enquiry, handle your request, remember your preferences, and keep the site secure.",
          "We align our handling of personal data with the applicable data-protection frameworks in Egypt and Saudi Arabia (see the frameworks listed in the Legal Center). If you have a question about how a specific purpose is handled, contact us through the [[Privacy Requests|privacy-requests]] page.",
        ],
      },
      ar: {
        heading: "كيف نحصر استخدام معلوماتك",
        body: [
          "لا نستخدم المعلومات الموضّحة أعلاه إلا للأغراض المذكورة أعلاه. ولا نبيع معلوماتك الشخصية، ولا نستخدمها لأغراض غير ذات صلة، ولا نشاركها مع المعلنين.",
          "وحين تكون موافقتك هي الأساس لأمر اختياري (مثل اختيار تسويقي أو ملف ارتباط اختياري)، يكون ذلك الاختيار منفصلًا ومتوقفًا حتى توافق عليه، ويمكنك سحبه في أي وقت. أما ما عدا ذلك فنقتصر على ما يلزم للرد على استفسارك ومعالجة طلبك وتذكّر تفضيلاتك والحفاظ على أمن الموقع.",
          "ونوائم تعاملنا مع البيانات الشخصية مع أطر حماية البيانات المعمول بها في مصر والسعودية (انظر الأطر المذكورة في المركز القانوني). ولأي سؤال عن كيفية التعامل مع غرض معيّن، تواصل معنا عبر صفحة [[طلبات الخصوصية|privacy-requests]].",
        ],
      },
    },
    {
      id: "sharing-and-platforms",
      en: {
        heading: "Sharing, platforms and processors",
        body: [
          "When you continue to a platform (Education, Career, Freelancing, Kids), you leave this website and that platform's own terms and privacy notice apply. A choice you make here does not automatically authorize processing on another platform.",
          "Verified processors used by this website: our cloud hosting provider processes the data on our instructions (the website and its database run on cloud infrastructure in Europe — see [[International transfers|privacy#international-transfers]]). We do not use third-party analytics or advertising processors on this site.",
          "Email sent to our domain is routed to Google (Google Workspace, per our mail configuration), so Google processes inbound email on our behalf. We do not share your enquiry or request data with any other third party for its own purposes. If we add another processor in future, we will update this notice before relying on it.",
        ],
      },
      ar: {
        heading: "المشاركة والمنصات والمعالِجون",
        body: [
          "عند الانتقال إلى منصة (التعليم أو المسار المهني أو العمل الحر أو الأطفال)، تغادر هذا الموقع وتسري شروط تلك المنصة وإشعار خصوصيتها. والاختيار الذي تتخذه هنا لا يُصرّح تلقائيًا بالمعالجة على منصة أخرى.",
          "المعالِجون المؤكدون لهذا الموقع: يعالج مزوّد الاستضافة السحابية البيانات وفق تعليماتنا (يعمل الموقع وقاعدة بياناته على بنية سحابية في أوروبا — راجع [[النقل الدولي|privacy#international-transfers]]). ولا نستخدم معالِجي تحليلات أو إعلانات من أطراف ثالثة على هذا الموقع.",
          "يُوجَّه البريد المُرسَل إلى نطاقنا إلى Google (Google Workspace، وفق إعداد البريد لدينا)، لذا يعالج Google البريد الوارد نيابةً عنّا. ولا نشارك بيانات استفسارك أو طلبك مع أي طرف ثالث آخر لأغراضه الخاصة. وإذا أضفنا معالِجًا آخر مستقبلًا، فسنحدّث هذا الإشعار قبل الاعتماد عليه.",
        ],
      },
    },
    {
      id: "international-transfers",
      en: {
        heading: "International transfers",
        body: [
          "Where your data is hosted (verified fact): this website and its database run on cloud infrastructure located in Europe (an AWS data-centre region in Stockholm, Sweden). So if you use the site from Egypt, Saudi Arabia, or elsewhere, your enquiry data is processed on servers in the EU.",
          "Because the servers are in the EU, using the site from Egypt, Saudi Arabia or elsewhere involves a cross-border transfer of your enquiry data to that region. We process it only for the purposes described in this notice and apply the same protections wherever it is handled. If you have a question about international transfers of your data, contact us through the [[Privacy Requests|privacy-requests]] page.",
        ],
      },
      ar: {
        heading: "النقل الدولي للبيانات",
        body: [
          "مكان استضافة بياناتك (حقيقة مؤكدة): يعمل هذا الموقع وقاعدة بياناته على بنية سحابية في أوروبا (منطقة مركز بيانات لـ AWS في ستوكهولم بالسويد). لذا إذا استخدمت الموقع من مصر أو السعودية أو غيرهما، تُعالَج بيانات استفسارك على خوادم في الاتحاد الأوروبي.",
          "ولأن الخوادم موجودة في الاتحاد الأوروبي، فإن استخدام الموقع من مصر أو السعودية أو غيرهما يتضمّن نقلًا لبيانات استفسارك عبر الحدود إلى تلك المنطقة. ونعالجها فقط للأغراض الموضّحة في هذا الإشعار ونطبّق الحماية نفسها أينما عولجت. ولأي سؤال عن النقل الدولي لبياناتك، تواصل معنا عبر صفحة [[طلبات الخصوصية|privacy-requests]].",
        ],
      },
    },
    {
      id: "retention-and-rights",
      en: {
        heading: "Keeping data and your rights",
        body: [
          "We keep each type of record only as long as needed for the purpose it was collected for, plus a reasonable follow-up period, and then delete it. Server access and error logs are rotated daily and kept for about 14 days (as noted above). If you want your data removed sooner, you can ask us — see below.",
          "You may ask to access, correct or delete your data, or withdraw an optional consent, through the [[Privacy Requests|privacy-requests]] page. Submitting a request gives you a receipt reference confirming we received it — a receipt confirms receipt, not completion. Each request is reviewed by our team, and we verify your identity before any disclosure, change or deletion; we never act on an email address alone.",
        ],
      },
      ar: {
        heading: "حفظ البيانات وحقوقك",
        body: [
          "نحتفظ بكل نوع من السجلات فقط للمدة اللازمة للغرض الذي جُمع من أجله، مع فترة متابعة معقولة، ثم نحذفه. وتُدوَّر سجلات وصول الخادم والأخطاء يوميًا وتُحفظ نحو 14 يومًا (كما ذُكر أعلاه). وإذا رغبت في حذف بياناتك قبل ذلك، فيمكنك أن تطلب منّا — انظر أدناه.",
          "ويمكنك طلب الاطّلاع على بياناتك أو تصحيحها أو حذفها، أو سحب موافقة اختيارية، عبر [[صفحة طلبات الخصوصية|privacy-requests]]. ويمنحك تقديم الطلب رقمًا مرجعيًا يؤكد استلامنا له — والإيصال يؤكد الاستلام لا الاكتمال. ويراجع فريقنا كل طلب، ونتحقق من هويتك قبل أي إفصاح أو تغيير أو حذف؛ ولا نتصرّف بالاعتماد على البريد الإلكتروني وحده.",
        ],
      },
    },
    {
      id: "children",
      en: {
        heading: "Children",
        body: [
          "This Master website is intended for adults exploring the ecosystem, including parents. It does not create child accounts or knowingly collect children's data. The USAM Kids platform runs its own age-appropriate rules and parent/guardian notices, which apply when you continue to Kids — review them on that platform before a child uses it. Please do not include a child's unnecessary personal details in a general enquiry here.",
        ],
      },
      ar: {
        heading: "الأطفال",
        body: [
          "هذا الموقع الرئيسي موجّه للبالغين الذين يستكشفون المنظومة، بمن فيهم أولياء الأمور. وهو لا يُنشئ حسابات للأطفال ولا يجمع بيانات الأطفال عن علم. وتطبّق منصة «يوزام للأطفال» قواعدها الملائمة للعمر وإشعارات ولي الأمر، وتسري عند الانتقال إليها — راجعها على تلك المنصة قبل أن يستخدمها طفل. ويُرجى عدم إدراج بيانات شخصية غير ضرورية عن طفل في استفسار عام هنا.",
        ],
      },
    },
    {
      id: "changes-and-contact",
      en: {
        heading: "Changes and contact",
        body: [
          "We keep previous versions of this policy and record its version with your acknowledgement. If we make a material change we will show it appropriately rather than forcing acceptance on every visit.",
          `Contact us about this policy: ${CONTACT_DETAILS.en} You can also submit a request through the [[Privacy Requests|privacy-requests]] page.`,
        ],
      },
      ar: {
        heading: "التغييرات والتواصل",
        body: [
          "نحتفظ بالإصدارات السابقة من هذه السياسة ونسجّل إصدارها مع إقرارك. وإذا أجرينا تغييرًا جوهريًا فسنعرضه بشكل مناسب بدلًا من فرض القبول في كل زيارة.",
          `للتواصل بشأن هذه السياسة: ${CONTACT_DETAILS.ar} ويمكنك أيضًا إرسال طلب عبر [[صفحة طلبات الخصوصية|privacy-requests]].`,
        ],
      },
    },
  ],
};

const terms: Policy = {
  type: "terms",
  path: "/terms",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS.terms,
  approval: DRAFT,
  title: { en: "Terms of Use", ar: "شروط الاستخدام" },
  scope: {
    en: "The rules for using the USAM Master website. Buying, accounts, and services happen on the platforms under their own terms.",
    ar: "قواعد استخدام موقع يوزام الرئيسي. أما الشراء والحسابات والخدمات فتتم على المنصات وفق شروطها الخاصة.",
  },
  appliesTo: {
    en: "usamif.com. These terms do not govern platform purchases or accounts.",
    ar: "موقع usamif.com. ولا تحكم هذه الشروط مشتريات المنصات أو حساباتها.",
  },
  audience: "all",
  sections: [
    {
      id: "role",
      en: {
        heading: "What this website is",
        body: [
          "USAM Master is a discovery and enquiry portal. It presents the ecosystem, explains features, lets you send an enquiry, and directs you to the relevant platform. It does not sell products, process payments, or create a user account on this website.",
          "Access, subscriptions, payments, certificates and service conditions belong to the platform you choose to enter (Education, Career, Freelancing, Kids). Review that platform's own terms before committing.",
        ],
      },
      ar: {
        heading: "ما هذا الموقع",
        body: [
          "يوزام الرئيسي بوابة اكتشاف واستفسار. تعرض المنظومة وتشرح المزايا وتتيح إرسال استفسار وتوجّهك إلى المنصة المناسبة. ولا تبيع منتجات ولا تعالج مدفوعات ولا تنشئ حسابًا على هذا الموقع.",
          "أما الدخول والاشتراكات والمدفوعات والشهادات وشروط الخدمة فتخص المنصة التي تختار دخولها (التعليم، المسار المهني، العمل الحر، الأطفال). راجع شروط تلك المنصة قبل الالتزام.",
        ],
      },
    },
    {
      id: "acceptable-use",
      en: {
        heading: "Acceptable use",
        body: [
          "Use the website lawfully. Do not attempt to disrupt it, misuse the enquiry forms to send unlawful, harmful or deceptive content, or submit another person's personal data without a lawful reason.",
          "Do not include passwords, payment card details or sensitive documents in a general enquiry; the enquiry channel is not a secure place for such data.",
        ],
      },
      ar: {
        heading: "الاستخدام المقبول",
        body: [
          "استخدم الموقع بشكل قانوني. ولا تحاول تعطيله، أو إساءة استخدام نماذج الاستفسار لإرسال محتوى غير قانوني أو ضار أو مضلّل، أو إرسال بيانات شخصية لغيرك دون سند قانوني.",
          "ولا تُدرج كلمات المرور أو بيانات بطاقات الدفع أو المستندات الحساسة في استفسار عام؛ فقناة الاستفسار ليست مكانًا آمنًا لمثل هذه البيانات.",
        ],
      },
    },
    {
      id: "enquiries",
      en: {
        heading: "Enquiries and responses",
        body: [
          "Submitting an enquiry does not create a contract or guarantee a specific outcome, price or timeline. We store your enquiry to respond and route it to the right team.",
          "Any pricing shown for a platform offer is indicative and is confirmed on the selling platform before any payment. See the [[Payment Security & Currency|payments]] page.",
        ],
      },
      ar: {
        heading: "الاستفسارات والردود",
        body: [
          "إرسال استفسار لا يُنشئ عقدًا ولا يضمن نتيجة أو سعرًا أو إطارًا زمنيًا محددًا. ونحفظ استفسارك للرد عليه وتوجيهه إلى الفريق المناسب.",
          "وأي سعر يُعرض لعرض منصة هو استرشادي ويُؤكَّد على المنصة البائعة قبل أي دفع. راجع [[صفحة أمان الدفع والعملة|payments]].",
        ],
      },
    },
    {
      id: "ip",
      en: {
        heading: "Content and intellectual property",
        body: [
          "The USAM name, brand, and the website's content are protected. You may not copy or reuse them beyond normal browsing without permission. Links to third parties are provided for convenience; we are not responsible for their content.",
        ],
      },
      ar: {
        heading: "المحتوى والملكية الفكرية",
        body: [
          "اسم يوزام وعلامتها ومحتوى الموقع محمية. ولا يجوز نسخها أو إعادة استخدامها خارج التصفح العادي دون إذن. والروابط إلى أطراف ثالثة مُقدَّمة للتسهيل، ولسنا مسؤولين عن محتواها.",
        ],
      },
    },
    {
      id: "liability-law",
      en: {
        heading: "Liability and governing law",
        body: [
          "The website is provided on an \"as available\" basis. To the extent permitted by law, we are not liable for decisions you make after leaving for a platform; those are governed by the platform's terms.",
          "These terms are governed by the laws applicable where USAM operates, and any dispute is subject to the competent courts there. Nothing in these terms removes consumer-protection rights that apply to you by law.",
        ],
      },
      ar: {
        heading: "المسؤولية والقانون الحاكم",
        body: [
          "يُقدَّم الموقع على أساس «حسب المتاح». وبالقدر الذي يسمح به القانون، لا نتحمّل المسؤولية عن القرارات التي تتخذها بعد مغادرتك إلى منصة؛ فتلك تحكمها شروط المنصة.",
          "تخضع هذه الشروط للقوانين المعمول بها في المكان الذي تعمل فيه يوزام، وتختص بأي نزاع المحاكم المختصة هناك. ولا شيء في هذه الشروط يلغي حقوق حماية المستهلك المقرّرة لك قانونًا.",
        ],
      },
    },
    {
      id: "contact",
      en: {
        heading: "Contact",
        body: [
          `Questions about these terms or this website: ${CONTACT_DETAILS.en} You can also use the [[Contact page|contact]].`,
        ],
      },
      ar: {
        heading: "التواصل",
        body: [
          `للاستفسار عن هذه الشروط أو هذا الموقع: ${CONTACT_DETAILS.ar} ويمكنك أيضًا استخدام [[صفحة التواصل|contact]].`,
        ],
      },
    },
  ],
};

const cookies: Policy = {
  type: "cookies",
  path: "/cookies",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS.cookies,
  approval: DRAFT,
  title: { en: "Cookie Policy", ar: "سياسة ملفات الارتباط" },
  scope: {
    en: "The browser storage this website uses. Today it uses only necessary/functional storage — no advertising or third-party analytics.",
    ar: "تخزين المتصفح الذي يستخدمه هذا الموقع. وهو حاليًا يستخدم فقط تخزينًا ضروريًا/وظيفيًا — دون إعلانات أو تحليلات من أطراف ثالثة.",
  },
  appliesTo: {
    en: "usamif.com. Platforms manage their own cookies separately.",
    ar: "موقع usamif.com. وتدير المنصات ملفات الارتباط الخاصة بها بشكل مستقل.",
  },
  audience: "all",
  sections: [
    {
      id: "summary",
      en: {
        heading: "The honest summary",
        body: [
          "This website currently stores only what it needs to work and to remember your choices. We do not use advertising cookies, tracking pixels, or third-party analytics here.",
          "Because there are no optional trackers today, you will not see a banner asking you to accept tracking. Cookie Settings still let you review exactly what is stored and clear functional preferences.",
        ],
      },
      ar: {
        heading: "الخلاصة الصادقة",
        body: [
          "يخزّن هذا الموقع حاليًا ما يلزمه للعمل ولتذكّر اختياراتك فقط. ولا نستخدم ملفات ارتباط إعلانية ولا بكسلات تتبّع ولا تحليلات من أطراف ثالثة هنا.",
          "ولعدم وجود أدوات تتبّع اختيارية اليوم، لن ترى شريطًا يطلب قبول التتبّع. ومع ذلك تتيح لك «إعدادات ملفات الارتباط» مراجعة ما هو مُخزَّن بدقّة ومسح التفضيلات الوظيفية.",
        ],
      },
    },
    {
      id: "necessary",
      en: {
        heading: "Necessary and functional storage",
        body: [
          "Language preference (usam-locale) and theme preference (usam-theme) are stored in your browser's local storage so the site remembers them. After you choose a language, or when a language saved earlier in this browser is restored, a first-party cookie with the same name (a necessary and functional preference; value en or ar, kept for one year) is also set so our server can send pages in that language; it is used for nothing else. Choosing a theme also saves the current language in local storage, so the cookie can then be set on a later visit. None of this is sent to an advertising network.",
          "A record of your cookie choice (usam-consent) is also stored so we can honor it and show it in Cookie Settings.",
          "Your Ask USAM message stays in the page's memory to produce a suggestion; it is not saved to a server or sent to an external model.",
        ],
      },
      ar: {
        heading: "التخزين الضروري والوظيفي",
        body: [
          "يُحفظ تفضيل اللغة (usam-locale) وتفضيل المظهر (usam-theme) في التخزين المحلي للمتصفح ليتذكّرهما الموقع. وبعد اختيارك للّغة، أو عند استعادة لغة محفوظة سابقًا في هذا المتصفح، يُضبط أيضًا ملف ارتباط من الموقع نفسه بالاسم ذاته (تفضيل ضروري ووظيفي؛ قيمته en أو ar، ويبقى سنة واحدة) ليرسل خادمنا الصفحات بتلك اللغة، ولا يُستخدم لأي غرض آخر. واختيار المظهر يحفظ أيضًا اللغة الحالية في التخزين المحلي، لذا قد يُضبط ملف الارتباط في زيارة لاحقة. ولا يُرسل شيء من ذلك إلى شبكة إعلانات.",
          "كما يُحفظ سجلّ اختيارك لملفات الارتباط (usam-consent) حتى نحترمه ونعرضه في الإعدادات.",
          "وتبقى رسالتك في «اسأل يوزام» في ذاكرة الصفحة لإنتاج اقتراح؛ ولا تُحفظ على خادم ولا تُرسل إلى نموذج خارجي.",
        ],
      },
    },
    {
      id: "optional",
      en: {
        heading: "Optional categories (if ever added)",
        body: [
          "If we later add analytics or marketing technologies, they will be off by default and loaded only after you choose to accept them in Cookie Settings. Rejecting optional cookies will never block ordinary use of the site.",
          "You can reopen Cookie Settings any time from the footer and change or withdraw your choice.",
        ],
      },
      ar: {
        heading: "الفئات الاختيارية (إن أُضيفت مستقبلًا)",
        body: [
          "إذا أضفنا لاحقًا تقنيات تحليلات أو تسويق، فستكون متوقفة افتراضيًا ولن تُحمّل إلا بعد اختيارك قبولها في الإعدادات. ورفض الملفات الاختيارية لن يمنع الاستخدام العادي للموقع أبدًا.",
          "ويمكنك إعادة فتح «إعدادات ملفات الارتباط» في أي وقت من التذييل وتغيير اختيارك أو سحبه.",
        ],
      },
    },
    {
      id: "browser-controls",
      en: {
        heading: "Browser controls",
        body: [
          "You can also clear stored site data from your browser's privacy settings. Clearing data resets your language, theme and cookie choice on this site.",
        ],
      },
      ar: {
        heading: "أدوات المتصفح",
        body: [
          "يمكنك أيضًا مسح بيانات الموقع المخزّنة من إعدادات الخصوصية في متصفحك. ويؤدي المسح إلى إعادة ضبط لغتك ومظهرك واختيارك لملفات الارتباط على هذا الموقع.",
        ],
      },
    },
  ],
};

const refunds: Policy = {
  type: "refunds",
  path: "/refunds",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS.refunds,
  approval: DRAFT,
  title: { en: "Refund & Cancellation Policy", ar: "سياسة الاسترداد والإلغاء" },
  scope: {
    en: "Where purchases happen and how refunds and cancellations are handled. The Master website does not take payment; each platform applies its own approved rules.",
    ar: "أين تتم المشتريات وكيف يُعالَج الاسترداد والإلغاء. لا يستقبل الموقع الرئيسي أي دفع؛ وتطبّق كل منصة قواعدها المعتمدة.",
  },
  appliesTo: {
    en: "Guidance that points to the selling platform. Binding refund rules live on each platform.",
    ar: "إرشاد يحيلك إلى المنصة البائعة. أما قواعد الاسترداد المُلزِمة فتوجد على كل منصة.",
  },
  audience: "all",
  sections: [
    {
      id: "where-purchases-happen",
      en: {
        heading: "Where purchases happen",
        body: [
          "You do not buy anything on usamif.com. Payments are made on the relevant platform — Education, Career, Freelancing or Kids — through that platform's checkout and payment provider.",
          "Because of that, the binding refund and cancellation rules are the ones published by the platform where you paid. This page helps you find the right place and understand the general shape of a request.",
        ],
      },
      ar: {
        heading: "أين تتم المشتريات",
        body: [
          "لا تشتري أي شيء على usamif.com. وتتم المدفوعات على المنصة المعنية — التعليم أو المسار المهني أو العمل الحر أو الأطفال — عبر صفحة الدفع ومزوّد الدفع الخاص بتلك المنصة.",
          "ولذلك فإن قواعد الاسترداد والإلغاء المُلزِمة هي التي تنشرها المنصة التي دفعت فيها. وتساعدك هذه الصفحة على الوصول إلى المكان الصحيح وفهم الشكل العام للطلب.",
        ],
      },
    },
    {
      id: "by-offering",
      en: {
        heading: "Rules depend on what you bought",
        body: [
          "Different offerings can have different rules: a subscription, a one-time course or bundle, a professional service or booking, and a freelancing/marketplace transaction are not the same.",
          "The exact eligibility windows, cancellation-versus-refund treatment, and processing timeframes for each offering are set and published by the platform where you bought it — check that platform's refund policy for the specifics. This Master page does not set a universal \"no refunds\" rule, and your applicable consumer rights are preserved.",
        ],
      },
      ar: {
        heading: "القواعد تعتمد على ما اشتريته",
        body: [
          "قد تختلف القواعد باختلاف العرض: فالاشتراك، والدورة أو الحزمة لمرة واحدة، والخدمة المهنية أو الحجز، ومعاملة العمل الحر/السوق ليست واحدة.",
          "ونوافذ الأهلية الدقيقة، ومعاملة الإلغاء مقابل الاسترداد، ومدد المعالجة لكل عرض تحدّدها وتنشرها المنصة التي اشتريت منها — راجع سياسة الاسترداد لتلك المنصة لمعرفة التفاصيل. ولا تضع هذه الصفحة الرئيسية قاعدة «لا استرداد» شاملة، وتُصان حقوق المستهلك المقرّرة لك.",
        ],
      },
    },
    {
      id: "how-to-request",
      en: {
        heading: "How to make a request",
        body: [
          "Start on the platform where you paid and use its refund/cancellation channel. Have your order or transaction reference ready — the platform needs it to locate your payment.",
          "A typical flow is: submit the request with the order reference, the platform reviews eligibility against its policy, and if approved the refund is returned to the original payment method. Timeframes are set by the platform and its payment provider — see [[Payment Security & Currency|payments]] for how and where payment happens.",
        ],
      },
      ar: {
        heading: "كيف تقدّم طلبًا",
        body: [
          "ابدأ من المنصة التي دفعت فيها واستخدم قناة الاسترداد/الإلغاء بها. وجهّز رقم طلبك أو معاملتك — تحتاجه المنصة لتحديد موقع دفعتك.",
          "والمسار المعتاد: تقديم الطلب مع رقم الطلب، ثم تراجع المنصة الأهلية وفق سياستها، وإذا تمت الموافقة يُعاد الاسترداد إلى وسيلة الدفع الأصلية. وتحدّد المنصة ومزوّد الدفع المدد الزمنية — راجع [[أمان الدفع والعملة|payments]] لمعرفة كيف وأين يتم الدفع.",
        ],
      },
    },
    {
      id: "central-routing",
      en: {
        heading: "If you contact us here",
        body: [
          "The fastest way to get a refund is to go straight to the platform where you paid — it holds your order and is the only party that can approve a refund. The Master website cannot approve, process, or escalate a refund.",
          `If you do send a refund-related message through this website, it is stored securely and you receive a reference number. That reference only confirms we received your message — it is not approval, and it is not confirmation that your request has been escalated or actioned. We do not currently operate an automated hand-off that forwards your message to a platform, so please also contact the platform directly. You can reach us at ${SITE_CONTACT.email} (${SITE_CONTACT.address.en}).`,
        ],
      },
      ar: {
        heading: "إذا تواصلت معنا هنا",
        body: [
          "أسرع طريقة للحصول على استرداد هي التوجّه مباشرةً إلى المنصة التي دفعت فيها — فهي التي تحتفظ بطلبك وهي الجهة الوحيدة التي يمكنها الموافقة على الاسترداد. ولا يمكن للموقع الرئيسي الموافقة على استرداد أو معالجته أو تصعيده.",
          `وإذا أرسلت رسالة متعلقة بالاسترداد عبر هذا الموقع، فإنها تُحفظ بأمان وتحصل على رقم مرجعي. وهذا الرقم يؤكد استلامنا لرسالتك فقط — وليس موافقة، وليس تأكيدًا بأن طلبك قد صُعِّد أو نُفِّذ. ولا نشغّل حاليًا تحويلًا تلقائيًا يمرّر رسالتك إلى منصة، لذا يرجى أيضًا التواصل مع المنصة مباشرةً. ويمكنك مراسلتنا على ${SITE_CONTACT.email} (${SITE_CONTACT.address.ar}).`,
        ],
      },
    },
  ],
};

const payments: Policy = {
  type: "payments",
  path: "/payments",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS.payments,
  approval: DRAFT,
  title: { en: "Payment Security & Currency", ar: "أمان الدفع والعملة" },
  scope: {
    en: "How and where payment happens, and how currency is shown. The Master website never collects card details.",
    ar: "كيف وأين يتم الدفع، وكيف تُعرض العملة. ولا يجمع الموقع الرئيسي بيانات البطاقات مطلقًا.",
  },
  appliesTo: {
    en: "usamif.com (informational). Actual processing happens on the platforms.",
    ar: "موقع usamif.com (معلوماتي). أما المعالجة الفعلية فتتم على المنصات.",
  },
  audience: "all",
  sections: [
    {
      id: "where-payment-happens",
      en: {
        heading: "Payment happens on the platform",
        body: [
          "This website does not have a cart, checkout, card form, or wallet. When an offer involves payment, it is completed on the relevant platform using that platform's configured payment provider.",
          "We do not ask for, receive, or store card numbers, CVV, or bank credentials on usamif.com. Never type payment details into an enquiry form. For returns, see [[Refunds & Cancellations|refunds]].",
        ],
      },
      ar: {
        heading: "الدفع يتم على المنصة",
        body: [
          "لا يحتوي هذا الموقع على سلة أو صفحة دفع أو نموذج بطاقة أو محفظة. وعندما يتضمّن العرض دفعًا، يُستكمل على المنصة المعنية عبر مزوّد الدفع المُهيّأ لتلك المنصة.",
          "ولا نطلب أرقام البطاقات أو رمز التحقق أو بيانات البنك ولا نستلمها ولا نخزّنها على usamif.com. ولا تُدخل بيانات الدفع في نموذج استفسار أبدًا. وللاسترداد، راجع [[الاسترداد والإلغاء|refunds]].",
        ],
      },
    },
    {
      id: "security-on-platforms",
      en: {
        heading: "Security on the selling platform",
        body: [
          "On a selling platform, payment is handled through the provider's hosted checkout or tokenized fields where supported, so card data is handled by the payment provider rather than kept in USAM application logs or support tools.",
          "What to expect: on the Master website you will never be asked for card details, so there is nothing to secure here. When you pay on a platform, the specific payment provider, security measures and any certifications are described by that platform at checkout. We only state security facts we can evidence; we do not display certification badges, bank-partnership claims, or card-network logos on this site.",
        ],
      },
      ar: {
        heading: "الأمان على المنصة البائعة",
        body: [
          "على المنصة البائعة، يُعالَج الدفع عبر صفحة الدفع المُستضافة لدى المزوّد أو الحقول المُرمَّزة حيثما يُتاح، بحيث يتولّى مزوّد الدفع بيانات البطاقة بدلًا من حفظها في سجلات تطبيقات يوزام أو أدوات الدعم.",
          "ما يمكنك توقّعه: لن يُطلب منك على الموقع الرئيسي أي بيانات بطاقة، لذا لا شيء لتأمينه هنا. وعند الدفع على منصة، تصف تلك المنصة مزوّد الدفع وإجراءات الأمان وأي شهادات عند صفحة الدفع. ونحن لا نذكر إلا حقائق أمان يمكننا إثباتها؛ ولا نعرض شارات شهادات أو ادّعاءات شراكة بنكية أو شعارات شبكات بطاقات على هذا الموقع.",
        ],
      },
    },
    {
      id: "payment-help",
      en: {
        heading: "Payment questions and complaints",
        body: [
          "For a charge, receipt, billing issue or refund, contact the platform where you paid first — it holds your order and is the only party that can review, correct or reverse a payment.",
          `If you have a question about the payment information on this website, or a payment issue or complaint you could not resolve with the platform, write to us. ${CONTACT_DETAILS.en} Please include the platform name and your order reference, and never send card numbers, security codes or banking passwords. This website cannot process, approve or reverse a payment or refund; we will point you to the right platform channel.`,
        ],
      },
      ar: {
        heading: "أسئلة وشكاوى الدفع",
        body: [
          "لأي خصم أو إيصال أو مشكلة فوترة أو استرداد، تواصل أولًا مع المنصة التي دفعت فيها — فهي التي تحتفظ بطلبك وهي الجهة الوحيدة التي يمكنها مراجعة الدفعة أو تصحيحها أو عكسها.",
          `وإذا كان لديك سؤال عن معلومات الدفع على هذا الموقع، أو مشكلة أو شكوى تتعلق بالدفع لم تتمكن من حلّها مع المنصة، فراسلنا. ${CONTACT_DETAILS.ar} يُرجى ذكر اسم المنصة ورقم طلبك، وعدم إرسال أرقام البطاقات أو رموز الأمان أو كلمات مرور البنك. ولا يستطيع هذا الموقع معالجة دفعة أو استردادٍ أو الموافقة عليهما أو عكسهما؛ وسنرشدك إلى قناة المنصة المناسبة.`,
        ],
      },
    },
    {
      id: "currency",
      en: {
        heading: "Currency and prices",
        body: [
          `The base currency for USAM-owned pricing is the Egyptian Pound (${BASE_CURRENCY}).`,
          "Any price you see for a platform offer reflects that platform's own pricing, and it is shown with the offering it belongs to and its currency. If a figure appears in another currency, it is only an indicative estimate (shown with the exchange-rate source and time) — not the amount you will actually be charged.",
          "The final charge currency, amount, taxes and fees are shown on the selling platform before you pay. Your card issuer may apply its own currency-conversion charge; that is between you and your issuer.",
        ],
      },
      ar: {
        heading: "العملة والأسعار",
        body: [
          "العملة الأساسية لتسعير يوزام هي الجنيه المصري (EGP).",
          "أي سعر تراه لعرض منصة يعكس تسعير تلك المنصة نفسها، ويُعرض مع العرض الذي يخصّه وعملته. وإذا ظهر مبلغ بعملة أخرى، فهو تقدير استرشادي فقط (يُعرض مع مصدر سعر الصرف ووقته) — وليس المبلغ الذي ستُخصَم به فعليًا.",
          "وتُعرض عملة الخصم النهائية ومبلغه والضرائب والرسوم على المنصة البائعة قبل الدفع. وقد يطبّق مُصدِر بطاقتك رسوم تحويل عملة خاصة به؛ وذلك بينك وبين المُصدِر.",
        ],
      },
    },
    {
      id: "historical",
      en: {
        heading: "Historical transactions",
        body: [
          "Transaction amounts are stored in the actual currency charged. Past transactions in another currency are not relabelled as EGP and marketplace contracts are not silently converted.",
        ],
      },
      ar: {
        heading: "المعاملات السابقة",
        body: [
          "تُخزَّن مبالغ المعاملات بالعملة الفعلية التي خُصمت بها. ولا يُعاد وسم المعاملات السابقة بعملة أخرى على أنها بالجنيه المصري، ولا تُحوَّل عقود السوق بصمت.",
        ],
      },
    },
  ],
};

const aiUse: Policy = {
  type: "ai-use",
  path: "/ai-use",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS["ai-use"],
  approval: DRAFT,
  title: { en: "AI & Data Use", ar: "الذكاء الاصطناعي واستخدام البيانات" },
  scope: {
    en: "What the Ask USAM guide on this website does with what you type. Platform AI features are disclosed on each platform.",
    ar: "ما يفعله دليل «اسأل يوزام» على هذا الموقع بما تكتبه. أما ميزات الذكاء الاصطناعي في المنصات فتُفصح عنها كل منصة.",
  },
  appliesTo: {
    en: "The Ask USAM guide on usamif.com.",
    ar: "دليل «اسأل يوزام» على usamif.com.",
  },
  audience: "all",
  sections: [
    {
      id: "what-the-guide-is",
      en: {
        heading: "What the Ask USAM guide is",
        body: [
          "Ask USAM on this website is a local goal matcher. It looks at the words you type to suggest which USAM platform fits your goal. It runs in your browser for routing and does not hold a connected conversation with an external AI model from this page.",
          "Your typed message stays in the page's memory to produce the suggestion. It is not saved to a server or sent to a third-party model from here. If you navigate away or close the tab, it is gone.",
        ],
      },
      ar: {
        heading: "ما هو دليل «اسأل يوزام»",
        body: [
          "«اسأل يوزام» على هذا الموقع هو مُطابِق أهداف محلي. ينظر إلى ما تكتبه ليقترح منصة يوزام المناسبة لهدفك. ويعمل في متصفحك لأغراض التوجيه، ولا يُجري محادثة متصلة بنموذج ذكاء اصطناعي خارجي من هذه الصفحة.",
          "وتبقى رسالتك المكتوبة في ذاكرة الصفحة لإنتاج الاقتراح. ولا تُحفظ على خادم ولا تُرسل إلى نموذج خارجي من هنا. وإذا غادرت الصفحة أو أغلقت التبويب، فإنها تزول.",
        ],
      },
    },
    {
      id: "no-automated-decisions",
      en: {
        heading: "No high-impact automated decisions here",
        body: [
          "The guide only suggests a starting point. It does not make account, payment, hiring, or eligibility decisions, and it does not profile you. Treat its suggestion as a starting point and use your own judgment.",
          "If a signal is stored to understand where visitors want to go, it records only the resolved product intent and language — never your raw message. See the [[Privacy Policy|privacy]] for how information is handled.",
        ],
      },
      ar: {
        heading: "لا قرارات آلية عالية الأثر هنا",
        body: [
          "يقترح الدليل نقطة بداية فقط. ولا يتخذ قرارات تتعلق بالحساب أو الدفع أو التوظيف أو الأهلية، ولا يصنّفك. فاعتبر اقتراحه نقطة انطلاق واستخدم تقديرك.",
          "وإذا خُزّنت إشارة لفهم وجهة الزوّار، فإنها تسجّل القصد تجاه المنتج واللغة فقط — ولا تسجّل رسالتك الأصلية أبدًا. راجع [[سياسة الخصوصية|privacy]] لمعرفة كيفية التعامل مع المعلومات.",
        ],
      },
    },
    {
      id: "platform-ai",
      en: {
        heading: "AI on the platforms",
        body: [
          "The platforms may offer their own AI features (for example learning or career assistants). Those features — the data they use, their providers, and any human-review controls — are described on each platform; review that platform's own AI disclosure before using its AI features. The Ask USAM guide on this website does not connect to those platform features.",
        ],
      },
      ar: {
        heading: "الذكاء الاصطناعي في المنصات",
        body: [
          "قد تقدّم المنصات ميزات ذكاء اصطناعي خاصة بها (مثل مساعدي التعلم أو المسار المهني). وتوصف تلك الميزات — والبيانات التي تستخدمها ومزوّدوها وأي ضوابط للمراجعة البشرية — على كل منصة؛ فراجع إفصاح الذكاء الاصطناعي الخاص بتلك المنصة قبل استخدام ميزاتها. ولا يتصل دليل «اسأل يوزام» على هذا الموقع بتلك الميزات في المنصات.",
        ],
      },
    },
  ],
};

const privacyRequests: Policy = {
  type: "privacy-requests",
  path: "/privacy-requests",
  version: BASELINE_VERSION,
  effectiveAt: noEffectiveDate,
  updatedAt: REVISIONS["privacy-requests"],
  approval: DRAFT,
  title: { en: "Privacy Requests & Contact", ar: "طلبات الخصوصية والتواصل" },
  scope: {
    en: "How to exercise your data rights for information this website holds, and how we verify and handle a request.",
    ar: "كيف تمارس حقوقك على البيانات التي يحتفظ بها هذا الموقع، وكيف نتحقق من الطلب ونعالجه.",
  },
  appliesTo: {
    en: "Data held by usamif.com (your enquiries and choices). Platform data is requested on the platform.",
    ar: "البيانات التي يحتفظ بها usamif.com (استفساراتك واختياراتك). أما بيانات المنصات فتُطلب على المنصة.",
  },
  audience: "all",
  sections: [
    {
      id: "what-you-can-ask",
      en: {
        heading: "What you can ask for",
        body: [
          "Subject to the applicable law, you can ask us to: confirm what enquiry data we hold about you and access it, correct it, delete it, or withdraw an optional consent (such as marketing). You can also ask a general privacy question.",
          "For browser preferences (language, theme, and your cookie choice), use Cookie Settings on the [[Cookie Policy|cookies]] page — you can review exactly what is stored and reset it there without making a request.",
          "The rights available to you follow the applicable data-protection framework in Egypt or Saudi Arabia, and some records may be kept where the law requires it. Tell us what you need and we will explain how your specific request is handled and what applies to it.",
        ],
      },
      ar: {
        heading: "ما يمكنك طلبه",
        body: [
          "وفقًا للقانون المعمول به، يمكنك أن تطلب منّا: تأكيد بيانات الاستفسار التي نحتفظ بها عنك والاطّلاع عليها، أو تصحيحها، أو حذفها، أو سحب موافقة اختيارية (مثل التسويق). ويمكنك أيضًا طرح سؤال عام عن الخصوصية.",
          "ولتفضيلات المتصفح (اللغة والمظهر واختيار ملفات الارتباط)، استخدم «إعدادات ملفات الارتباط» في صفحة [[سياسة ملفات الارتباط|cookies]] — حيث يمكنك مراجعة ما هو مخزَّن بدقّة وإعادة ضبطه دون تقديم طلب.",
          "تتبع الحقوق المتاحة لك إطار حماية البيانات المعمول به في مصر أو السعودية، وقد نحتفظ ببعض السجلات حين يقتضي القانون ذلك. أخبرنا بما تحتاجه وسنوضّح لك كيفية معالجة طلبك تحديدًا وما ينطبق عليه.",
        ],
      },
    },
    {
      id: "how-it-works",
      en: {
        heading: "How a request is handled",
        body: [
          "When you submit a request you receive a reference number as a receipt. The request is routed to the responsible staff member for review. The receipt confirms we received your request; it is not confirmation that the requested action has been carried out.",
          "Before we disclose, change or delete any data, we verify your identity. We do not action a deletion or export based on an email address alone, because that would let someone else act on your data. We may ask you to confirm details that match your enquiry. We handle requests as promptly as we reasonably can and will keep you informed of the outcome.",
        ],
      },
      ar: {
        heading: "كيف يُعالَج الطلب",
        body: [
          "عند تقديم طلب تحصل على رقم مرجعي كإيصال. ويُوجَّه الطلب إلى الموظف المسؤول للمراجعة. ويؤكد الإيصال استلامنا لطلبك؛ وهو ليس تأكيدًا بتنفيذ الإجراء المطلوب.",
          "وقبل الإفصاح عن أي بيانات أو تغييرها أو حذفها، نتحقق من هويتك. ولا ننفّذ حذفًا أو تصديرًا بالاعتماد على البريد الإلكتروني وحده، لأن ذلك قد يتيح لغيرك التصرّف ببياناتك. وقد نطلب منك تأكيد تفاصيل تطابق استفسارك. ونعالج الطلبات بأسرع ما نستطيع بشكل معقول، ونُطلعك على نتيجتها.",
        ],
      },
    },
    {
      id: "platform-data",
      en: {
        heading: "Data held by a platform",
        body: [
          "If your request concerns data held by a platform (your account, learning records, applications, payments), make the request on that platform, which operates its own Privacy Center and verification. We can point you to the right place.",
        ],
      },
      ar: {
        heading: "البيانات لدى منصة",
        body: [
          "إذا كان طلبك يخص بيانات لدى منصة (حسابك، سجلات التعلم، الطلبات، المدفوعات)، فقدّم الطلب على تلك المنصة التي تشغّل مركز خصوصية وتحققًا خاصًا بها. ويمكننا إرشادك إلى المكان الصحيح.",
        ],
      },
    },
    {
      id: "contact",
      en: {
        heading: "Contact",
        body: [
          `The form on this page is the quickest way to make a request. For anything else about your information: ${CONTACT_DETAILS.en} Please do not include passwords or payment details in an email.`,
        ],
      },
      ar: {
        heading: "التواصل",
        body: [
          `النموذج في هذه الصفحة هو أسرع وسيلة لتقديم طلب. ولأي أمر آخر يتعلق بمعلوماتك: ${CONTACT_DETAILS.ar} يُرجى عدم إدراج كلمات المرور أو بيانات الدفع في أي رسالة بريد إلكتروني.`,
        ],
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Registry + lookup helpers (the single source consumed by pages + the API).
// ---------------------------------------------------------------------------

export const POLICIES: Record<PolicyType, Policy> = {
  privacy,
  terms,
  cookies,
  refunds,
  payments,
  "ai-use": aiUse,
  "privacy-requests": privacyRequests,
};

export const POLICY_TYPES = Object.keys(POLICIES) as PolicyType[];

/** Order shown in the Legal Center index. */
export const LEGAL_CENTER_ORDER: PolicyType[] = [
  "privacy",
  "terms",
  "cookies",
  "refunds",
  "payments",
  "ai-use",
  "privacy-requests",
];

export function getPolicy(type: string): Policy | null {
  return (POLICIES as Record<string, Policy>)[type] ?? null;
}

/** Map a public route path (e.g. "/privacy") to its policy, if any. */
export function policyByPath(path: string): Policy | null {
  const normalized = path.replace(/\/+$/, "") || "/";
  return POLICY_TYPES.map((t) => POLICIES[t]).find((p) => p.path === normalized) ?? null;
}

/** Localized view of a policy for rendering. */
export function localizedPolicy(policy: Policy, locale: Locale) {
  return {
    type: policy.type,
    path: policy.path,
    version: policy.version,
    effectiveAt: policy.effectiveAt,
    updatedAt: policy.updatedAt,
    approval: policy.approval,
    title: policy.title[locale],
    scope: policy.scope[locale],
    appliesTo: policy.appliesTo[locale],
    audience: policy.audience,
    sections: policy.sections.map((s) => ({
      id: s.id,
      heading: s[locale].heading,
      body: s[locale].body,
      pending: s.pending === true,
    })),
  };
}

export type LocalizedPolicy = ReturnType<typeof localizedPolicy>;


