"use client";

import { useSiteNotices } from "./site-notices";
import { focusFirstProblem } from "./form-error";

// Same single-key submit loop as EnquiryForm: submitEnquiry owns the Idempotency-Key
// (one per form, reused on a retry of the same body, new on a changed body or after our
// API's 500 envelope). Success only on 200/201 with a reference; every error keeps the data.

import { newKeyBox, submitEnquiry } from "./enquiry-submit";
import { FieldError, fieldA11y } from "./field-error";
import { lazy, Suspense, type ComponentType, useEffect, useRef, useState } from "react";
import { CONTACT_ENQUIRY_KINDS, ENQUIRY_PRODUCTS } from "@/db/schema";
import { isolateLtr } from "./bidi";
import { AcceptanceFields, useLegalRequirements } from "./legal-acceptance";

// Decorative only: if the chunk fails to load, show nothing rather than lose the state view.
const SuccessMark = lazy<ComponentType<{ size?: number }>>(() => import("./anim/success-mark").catch(() => ({ default: () => null })));

type Locale = "en" | "ar";

type FormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success"; reference: string; notificationStatus: string }
  | { kind: "error"; message: string; fieldErrors?: Record<string, string[]> };

const t = {
  en: {
    heading: "Send an enquiry",
    intro: "General questions, partnerships, or enterprise needs. We store your message securely and reply by email.",
    name: "Your name",
    email: "Reply email",
    organization: "Organization (optional)",
    kind: "Enquiry type",
    product: "Related product (optional)",
    none: "Not specific",
    message: "Message",
    messageHint: "Describe what you want to achieve. Do not include passwords or payment details.",
    submit: "Send enquiry",
    submitting: "Sending…",
    successTitle: "Enquiry received",
    successBody: "Keep this reference for follow-up:",
    notifyPending: "Your enquiry is saved. The notice to the team is queued.",
    notifyUnconfigured: "Notifications are not configured yet, so your enquiry is saved and queued for the team.",
    errorTitle: "We could not send that",
    kinds: { general: "General", "product-help": "Product help", partnership: "Partnership", government: "Government", enterprise: "Enterprise" } as Record<string, string>,
    products: { education: "Education", career: "Career", freelancing: "Freelancing", kids: "Kids", languages: "Languages", communities: "Communities", ecosystem: "Ecosystem" } as Record<string, string>,
    required: "Please complete the required fields.",
    offline: "Could not reach the server. Please try again.",
  },
  ar: {
    heading: "أرسل استفسارًا",
    intro: "للأسئلة العامة أو الشراكات أو احتياجات المؤسسات. نحفظ رسالتك بأمان ونرد عبر البريد الإلكتروني.",
    name: "الاسم",
    email: "بريد الرد",
    organization: "المؤسسة (اختياري)",
    kind: "نوع الاستفسار",
    product: "المنتج المعني (اختياري)",
    none: "غير محدد",
    message: "الرسالة",
    messageHint: "صف ما تريد تحقيقه. لا تُدرج كلمات المرور أو بيانات الدفع.",
    submit: "إرسال الاستفسار",
    submitting: "جارٍ الإرسال…",
    successTitle: "تم استلام الاستفسار",
    successBody: "احتفظ بهذا الرقم المرجعي للمتابعة:",
    notifyPending: "تم حفظ استفسارك. إشعار الفريق في قائمة الانتظار.",
    notifyUnconfigured: "لم تُفعّل الإشعارات بعد، لذا حُفظ استفسارك وأُدرج في قائمة انتظار الفريق.",
    errorTitle: "تعذّر إرسال الاستفسار",
    kinds: { general: "عام", "product-help": "مساعدة في منتج", partnership: "شراكة", government: "جهة حكومية", enterprise: "مؤسسة" } as Record<string, string>,
    products: { education: "التعليم", career: "المسار المهني", freelancing: "العمل الحر", kids: "الأطفال", languages: "اللغات", communities: "المجتمعات", ecosystem: "المنظومة" } as Record<string, string>,
    required: "يرجى إكمال الحقول المطلوبة.",
    offline: "تعذّر الاتصال. حاول مرة أخرى.",
  },
} as const;

export function ContactLeadForm({ locale }: { locale: Locale }) {
  const notices = useSiteNotices();
  const L = t[locale];
  const [state, setState] = useState<FormState>({ kind: "idle" });
  const requirements = useLegalRequirements();
  const keyBox = useRef(newKeyBox());
  const errorRef = useRef<HTMLParagraphElement>(null);
  // After a failed send, move focus to the error at the top of the form (role=alert still announces it).
  const errorMessage = state.kind === "error" ? state.message : null;
  useEffect(() => {
    if (errorMessage !== null) focusFirstProblem(errorRef.current);
  }, [errorMessage, state]);

  const fe = state.kind === "error" ? state.fieldErrors : undefined;
  const fp = (name: string) => fieldA11y(fe, locale, name, "contact");
  const fx = (name: string) => <FieldError fieldErrors={fe} locale={locale} name={name} idPrefix="contact" />;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind === "submitting") return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      organization: String(data.get("organization") ?? "").trim() || undefined,
      kind: String(data.get("kind") ?? "general"),
      product: data.get("product") ? String(data.get("product")) : undefined,
      locale,
      message: String(data.get("message") ?? "").trim(),
      marketingOptIn: data.get("marketingOptIn") === "on",
      // Accurate acceptance signals. The server derives whether Terms are
      // actually required (published) and records evidence against the SERVER's
      // version — it does not trust a client version string. When Terms are
      // published, the required checkbox named `terms` carries the acceptance;
      // when draft, there is no checkbox and the server records notice
      // presentation only. `privacyAcknowledged` mirrors a published Terms tick.
      structured: {
        termsPresented: requirements.terms.published,
        termsAccepted: data.get("terms") === "on",
        privacyAcknowledged: requirements.privacy.published && data.get("terms") === "on",
      },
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
        required: L.required,
        offline: L.offline,
      }),
    );
  }

  if (state.kind === "success") {
    return (
      <section className="lead-form lead-form-success" role="status" aria-live="polite">
        <span className="state-art" aria-hidden="true">
          <Suspense fallback={null}><SuccessMark /></Suspense>
        </span>
        <h2>{L.successTitle}</h2>
        <p>{L.successBody}</p>
        <p className="lead-reference"><bdi>{state.reference}</bdi></p>
        <p className="lead-note">
          {state.notificationStatus === "not_configured" ? L.notifyUnconfigured : L.notifyPending}
        </p>
      </section>
    );
  }

  if (notices && !notices.contactForm.open && state.kind !== "submitting") {
    return (
      <section className="lead-form">
        <h2>{L.heading}</h2>
        <p role="status">{notices.contactForm.message[locale]}</p>
      </section>
    );
  }

  const submitting = state.kind === "submitting";

  return (
    <section className="lead-form">
      <h2>{L.heading}</h2>
      <p className="lead-intro">{L.intro}</p>
      {state.kind === "error" && (
        <p ref={errorRef} tabIndex={-1} className="lead-error" role="alert">
          <strong>{L.errorTitle}:</strong> {isolateLtr(state.message)}
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <label>
          {L.name}
          <input name="name" type="text" required minLength={2} maxLength={120} autoComplete="name" {...fp("name")} />
          {fx("name")}
        </label>
        <label>
          {L.email}
          <input name="email" type="email" required maxLength={254} autoComplete="email" dir="ltr" {...fp("email")} />
          {fx("email")}
        </label>
        <label>
          {L.organization}
          <input name="organization" type="text" maxLength={200} autoComplete="organization" {...fp("organization")} />
          {fx("organization")}
        </label>
        <label>
          {L.kind}
          <select name="kind" defaultValue="general" {...fp("kind")}>
            {CONTACT_ENQUIRY_KINDS.map((k) => (
              <option key={k} value={k}>{L.kinds[k] ?? k}</option>
            ))}
          </select>
          {fx("kind")}
        </label>
        <label>
          {L.product}
          <select name="product" defaultValue="" {...fp("product")}>
            <option value="">{L.none}</option>
            {ENQUIRY_PRODUCTS.map((p) => (
              <option key={p} value={p}>{L.products[p] ?? p}</option>
            ))}
          </select>
          {fx("product")}
        </label>
        <label>
          {L.message}
          <textarea name="message" required minLength={10} maxLength={4000} rows={5} {...fp("message")} />
          <span className="lead-hint">{L.messageHint}</span>
          {fx("message")}
        </label>
        <AcceptanceFields locale={locale} requirements={requirements} />
        <button className="primary-button" type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? L.submitting : L.submit}
        </button>
      </form>
    </section>
  );
}
