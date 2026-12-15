"use client";

import { focusFirstProblem } from "./form-error";

// Structured partnership/proposal enquiry forms for Enterprises and Government.
// Reuses the exact submit/idempotency/success architecture of ContactLeadForm:
//   - one Idempotency-Key per form instance (prevents duplicate submissions)
//   - success shown ONLY after the server returns 201 + a reference
//   - entered data is preserved on recoverable errors (the form is not reset)
//   - submits to POST /api/v1/leads with a validated `structured` block
//
// Two variants differ in their field set and controlled vocabularies; both
// post to the same canonical endpoint. No field is concatenated into message.

import { newKeyBox, submitEnquiry } from "./enquiry-submit";
import { FieldError, fieldA11y } from "./field-error";
import { lazy, Suspense, type ComponentType, useEffect, useRef, useState } from "react";
import {
  BUDGET_RANGES,
  ENTERPRISE_ENQUIRY_TYPES,
  GOVERNMENT_INITIATIVE_TYPES,
  PARTICIPANT_RANGES,
  TIMELINE_OPTIONS,
} from "@/db/schema";
import { AcceptanceFields, useLegalRequirements } from "./legal-acceptance";
import { isolateLtr } from "./bidi";

// Decorative only: if the chunk fails to load, show nothing rather than lose the state view.
const SuccessMark = lazy<ComponentType<{ size?: number }>>(() => import("./anim/success-mark").catch(() => ({ default: () => null })));

type Locale = "en" | "ar";
type Variant = "enterprise" | "government";

type FormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success"; reference: string; notificationStatus: string }
  | { kind: "error"; message: string; fieldErrors?: Record<string, string[]> };

const common = {
  en: {
    name: "Full name",
    email: "Work email",
    role: "Job title / role",
    phone: "Phone (optional)",
    country: "Country",
    timeline: "Expected timeline",
    message: "Description",
    submit: "Submit enquiry",
    submitting: "Submitting…",
    successTitle: "Enquiry received",
    successBody: "Keep this reference for follow-up:",
    notifyPending: "Your enquiry is saved. The notice to the team is queued.",
    notifyUnconfigured: "Notifications are not configured yet, so your enquiry is saved and queued for the team.",
    errorTitle: "We could not submit that",
    required: "Please complete the required fields.",
    offline: "Could not reach the server. Please try again.",
    nextTitle: "What happens next",
    nextSteps: [
      "The USAM team receives your enquiry.",
      "The team reviews it and passes it to the right person.",
      "The team replies by email to the address you gave.",
    ],
    nextNote: "Your reference number shows on this page right after you send. We do not send you a copy by email yet, so keep the reference.",
    choose: "Select…",
    optional: "optional",
    timelines: { immediate: "As soon as possible", "1-3-months": "1–3 months", "3-6-months": "3–6 months", "6-12-months": "6–12 months", "not-decided": "Not decided yet" } as Record<string, string>,
    ranges: { "1-10": "1–10", "11-50": "11–50", "51-200": "51–200", "201-1000": "201–1000", "1000+": "1000+" } as Record<string, string>,
    budgets: { "under-10k": "Under 10k", "10k-50k": "10k–50k", "50k-250k": "50k–250k", "250k-plus": "250k+", "prefer-to-discuss": "Prefer to discuss" } as Record<string, string>,
  },
  ar: {
    name: "الاسم الكامل",
    email: "البريد المهني",
    role: "المسمى الوظيفي / الدور",
    phone: "الهاتف (اختياري)",
    country: "الدولة",
    timeline: "الإطار الزمني المتوقع",
    message: "الوصف",
    submit: "إرسال الطلب",
    submitting: "جارٍ الإرسال…",
    successTitle: "تم استلام الطلب",
    successBody: "احتفظ بهذا الرقم المرجعي للمتابعة:",
    notifyPending: "تم حفظ طلبك. إشعار الفريق في قائمة الانتظار.",
    notifyUnconfigured: "لم تُفعّل الإشعارات بعد، لذا حُفظ طلبك وأُدرج في قائمة انتظار الفريق.",
    errorTitle: "تعذّر إرسال الطلب",
    required: "يرجى إكمال الحقول المطلوبة.",
    offline: "تعذّر الاتصال. حاول مرة أخرى.",
    nextTitle: "ماذا يحدث بعد ذلك",
    nextSteps: [
      "يستلم فريق USAM طلبك.",
      "يراجع الفريق الطلب ويحوّله إلى المختص.",
      "يرد عليك الفريق عبر البريد الإلكتروني على العنوان الذي كتبته.",
    ],
    nextNote: "يظهر رقمك المرجعي في هذه الصفحة فور الإرسال. لا نرسل لك نسخة بالبريد الإلكتروني حاليًا، فاحتفظ بالرقم.",
    choose: "اختر…",
    optional: "اختياري",
    timelines: { immediate: "في أقرب وقت", "1-3-months": "١–٣ أشهر", "3-6-months": "٣–٦ أشهر", "6-12-months": "٦–١٢ شهرًا", "not-decided": "لم يُحدَّد بعد" } as Record<string, string>,
    ranges: { "1-10": "١–١٠", "11-50": "١١–٥٠", "51-200": "٥١–٢٠٠", "201-1000": "٢٠١–١٠٠٠", "1000+": "+١٠٠٠" } as Record<string, string>,
    budgets: { "under-10k": "أقل من ١٠ آلاف", "10k-50k": "١٠–٥٠ ألفًا", "50k-250k": "٥٠–٢٥٠ ألفًا", "250k-plus": "+٢٥٠ ألفًا", "prefer-to-discuss": "أفضّل المناقشة" } as Record<string, string>,
  },
} as const;

const variantCopy = {
  enterprise: {
    en: {
      heading: "Partner with USAM",
      intro: "Tell us about your hiring, workforce, or partnership need. We store your enquiry securely and reply by email.",
      org: "Organization",
      type: "Enquiry type",
      size: "Team / participant size",
      budget: "Budget range",
      types: { hiring: "Hiring & talent", "workforce-development": "Workforce development", "project-expertise": "Project expertise", partnership: "Partnership", other: "Other" } as Record<string, string>,
      marketing: "Send me occasional USAM updates (optional)",
    },
    ar: {
      heading: "اشترك مع يوزام",
      intro: "أخبرنا باحتياجك في التوظيف أو تطوير القوى العاملة أو الشراكة. نحفظ طلبك بأمان ونرد عبر البريد.",
      org: "المؤسسة",
      type: "نوع الطلب",
      size: "حجم الفريق / المشاركين",
      budget: "نطاق الميزانية",
      types: { hiring: "التوظيف والمواهب", "workforce-development": "تطوير القوى العاملة", "project-expertise": "خبرات المشاريع", partnership: "شراكة", other: "أخرى" } as Record<string, string>,
      marketing: "أرسلوا لي تحديثات يوزام أحيانًا (اختياري)",
    },
  },
  government: {
    en: {
      heading: "Government programs & partnerships",
      intro: "Describe your initiative. We store your proposal securely and reply by email.",
      org: "Institution / entity",
      type: "Initiative type",
      size: "Estimated participants",
      beneficiaries: "Intended beneficiaries",
      types: { "learning-program": "Learning program", "talent-development": "Talent development", "youth-program": "Youth program", "innovation-partnership": "Innovation partnership", other: "Other" } as Record<string, string>,
    },
    ar: {
      heading: "برامج وشراكات حكومية",
      intro: "صف مبادرتك. نحفظ مقترحك بأمان ونرد عبر البريد الإلكتروني.",
      org: "الجهة / المؤسسة",
      type: "نوع المبادرة",
      size: "العدد التقديري للمشاركين",
      beneficiaries: "الفئات المستفيدة",
      types: { "learning-program": "برنامج تعليمي", "talent-development": "تطوير المواهب", "youth-program": "برنامج شبابي", "innovation-partnership": "شراكة ابتكار", other: "أخرى" } as Record<string, string>,
    },
  },
} as const;

export function EnquiryForm({ locale, variant }: { locale: Locale; variant: Variant }) {
  const C = common[locale];
  const V = variantCopy[variant][locale];
  const kind = variant === "enterprise" ? "enterprise" : "government";
  const typeOptions = variant === "enterprise" ? ENTERPRISE_ENQUIRY_TYPES : GOVERNMENT_INITIATIVE_TYPES;
  const typeLabels = variantCopy[variant][locale].types;

  const [state, setState] = useState<FormState>({ kind: "idle" });
  const requirements = useLegalRequirements();
  const keyBox = useRef(newKeyBox());
  const errorRef = useRef<HTMLParagraphElement>(null);
  // After a failed send, move focus to the error at the top of the form, so a sighted
  // keyboard user at the submit button sees it (the role=alert still announces it).
  const errorMessage = state.kind === "error" ? state.message : null;
  useEffect(() => {
    if (errorMessage !== null) focusFirstProblem(errorRef.current);
  }, [errorMessage, state]);

  // Per-field errors from the API: aria-invalid + aria-describedby on the field, message under it.
  const fe = state.kind === "error" ? state.fieldErrors : undefined;
  const fp = (name: string) => fieldA11y(fe, locale, name, variant);
  const fx = (name: string) => <FieldError fieldErrors={fe} locale={locale} name={name} idPrefix={variant} />;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind === "submitting") return;
    const data = new FormData(event.currentTarget);

    const val = (k: string) => {
      const v = data.get(k);
      const s = typeof v === "string" ? v.trim() : "";
      return s === "" ? undefined : s;
    };

    const accepted = data.get("terms") === "on";
    const structured: Record<string, unknown> = {
      role: val("role"),
      phone: val("phone"),
      country: val("country"),
      enquiryType: val("enquiryType"),
      participantRange: val("participantRange"),
      timeline: val("timeline"),
      // Accurate acceptance signals. The server derives the real requirement
      // from the published policy state and records evidence against its own
      // version; it does not trust a client version string. When Terms are
      // draft there is no `terms` checkbox and the server records notice
      // presentation only — submission stays usable.
      termsPresented: requirements.terms.published,
      termsAccepted: accepted,
      privacyAcknowledged: requirements.privacy.published && accepted,
    };
    if (variant === "enterprise") structured.budgetRange = val("budgetRange");
    if (variant === "government") structured.beneficiaries = val("beneficiaries");

    const payload = {
      name: val("name") ?? "",
      email: val("email") ?? "",
      organization: val("organization"),
      kind,
      locale,
      message: val("message") ?? "",
      marketingOptIn: data.get("marketingOptIn") === "on",
      structured,
    };

    setState({ kind: "submitting" });
    // Success only for a 200/201 answer with a reference. Any error keeps the
    // form mounted (it is never reset), so the entered data stays for a retry.
    setState(
      await submitEnquiry({
        fetchFn: (input, init) => fetch(input, init),
        box: keyBox.current,
        payload,
        locale,
        required: C.required,
        offline: C.offline,
      }),
    );
  }

  if (state.kind === "success") {
    return (
      <section className="lead-form lead-form-success" role="status" aria-live="polite">
        <span className="state-art" aria-hidden="true">
          <Suspense fallback={null}><SuccessMark /></Suspense>
        </span>
        <h2>{C.successTitle}</h2>
        <p>{C.successBody}</p>
        <p className="lead-reference"><bdi>{state.reference}</bdi></p>
        <p className="lead-note">{state.notificationStatus === "not_configured" ? C.notifyUnconfigured : C.notifyPending}</p>
      </section>
    );
  }

  const submitting = state.kind === "submitting";

  return (
    <section className="lead-form enquiry-form">
      <h2>{V.heading}</h2>
      <p className="lead-intro">{V.intro}</p>
      {state.kind === "error" && (
        <p ref={errorRef} tabIndex={-1} className="lead-error" role="alert"><strong>{C.errorTitle}:</strong> {isolateLtr(state.message)}</p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <div className="enquiry-grid">
          <label>
            {C.name}
            <input name="name" type="text" required minLength={2} maxLength={120} autoComplete="name" {...fp("name")} />
            {fx("name")}
          </label>
          <label>
            {C.email}
            <input name="email" type="email" required maxLength={254} autoComplete="email" dir="ltr" {...fp("email")} />
            {fx("email")}
          </label>
          <label>
            {V.org}
            <input name="organization" type="text" required maxLength={200} autoComplete="organization" {...fp("organization")} />
            {fx("organization")}
          </label>
          <label>
            {C.role}
            <input name="role" type="text" maxLength={120} autoComplete="organization-title" {...fp("role")} />
            {fx("role")}
          </label>
          <label>
            {C.phone}
            <input name="phone" type="tel" maxLength={40} autoComplete="tel" dir="ltr" placeholder="+20 1XX XXX XXXX" {...fp("phone")} />
            {fx("phone")}
          </label>
          <label>
            {C.country}
            <input name="country" type="text" maxLength={80} autoComplete="country-name" {...fp("country")} />
            {fx("country")}
          </label>
          <label>
            {V.type}
            <select name="enquiryType" defaultValue="" {...fp("enquiryType")}>
              <option value="" disabled>{C.choose}</option>
              {typeOptions.map((o) => <option key={o} value={o}>{typeLabels[o] ?? o}</option>)}
            </select>
            {fx("enquiryType")}
          </label>
          <label>
            {V.size} <span className="field-optional">({C.optional})</span>
            <select name="participantRange" defaultValue="" {...fp("participantRange")}>
              <option value="">{C.choose}</option>
              {PARTICIPANT_RANGES.map((r) => <option key={r} value={r}>{C.ranges[r] ?? r}</option>)}
            </select>
            {fx("participantRange")}
          </label>
          <label>
            {C.timeline}
            <select name="timeline" defaultValue="" {...fp("timeline")}>
              <option value="">{C.choose}</option>
              {TIMELINE_OPTIONS.map((tm) => <option key={tm} value={tm}>{C.timelines[tm] ?? tm}</option>)}
            </select>
            {fx("timeline")}
          </label>
          {variant === "enterprise" && (
            <label>
              {variantCopy.enterprise[locale].budget} <span className="field-optional">({C.optional})</span>
              <select name="budgetRange" defaultValue="" {...fp("budgetRange")}>
                <option value="">{C.choose}</option>
                {BUDGET_RANGES.map((b) => <option key={b} value={b}>{C.budgets[b] ?? b}</option>)}
              </select>
              {fx("budgetRange")}
            </label>
          )}
        </div>

        {variant === "government" && (
          <label>
            {variantCopy.government[locale].beneficiaries}
            <textarea name="beneficiaries" maxLength={600} rows={2} {...fp("beneficiaries")} />
            {fx("beneficiaries")}
          </label>
        )}

        <label>
          {C.message}
          <textarea name="message" required minLength={10} maxLength={4000} rows={5} {...fp("message")} />
          {fx("message")}
        </label>

        <AcceptanceFields locale={locale} requirements={requirements} />

        <div className="lead-next lead-note">
          <h3>{C.nextTitle}</h3>
          <ol>
            {C.nextSteps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <p>{C.nextNote}</p>
        </div>

        <button className="primary-button" type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? C.submitting : C.submit}
        </button>
      </form>
    </section>
  );
}
