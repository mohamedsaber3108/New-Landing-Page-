"use client";

// Waitlist signup (LM-NF-10) for a product that is not open yet. Same submit,
// idempotency and success pattern as ContactLeadForm: one Idempotency-Key per
// form instance, success only after a 2xx with a reference, data kept on error.
// It posts kind "waitlist" to POST /api/v1/leads with email + product only, and
// the same acceptance block as the other forms. A repeat for the same email and
// product returns the same reference (the server stores one row).
//
// Not placed on any page yet: no product in data/products.ts is marked "not
// open yet". Where it goes is an owner decision.

import { lazy, Suspense, type ComponentType, useRef, useState } from "react";
import type { ENQUIRY_PRODUCTS } from "@/db/schema";
import { formErrorText } from "./form-error";
import { isolateLtr } from "./bidi";
import { AcceptanceFields, useLegalRequirements } from "./legal-acceptance";

// Decorative only: if the chunk fails to load, show nothing rather than lose the state view.
const SuccessMark = lazy<ComponentType<{ size?: number }>>(() => import("./anim/success-mark").catch(() => ({ default: () => null })));

type Locale = "en" | "ar";
type Product = (typeof ENQUIRY_PRODUCTS)[number];

type FormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success"; reference: string }
  | { kind: "error"; message: string };

const t = {
  en: {
    heading: "Join the waitlist",
    intro: (product: string) => `${product} is not open yet. Leave your email and we will tell you when it opens.`,
    email: "Email",
    submit: "Join the waitlist",
    submitting: "Sending…",
    successTitle: "You are on the waitlist",
    successBody: "Keep this reference:",
    successNote: "Your email is saved for this product's waitlist only.",
    errorTitle: "We could not add you",
    required: "Please enter a valid email.",
    offline: "Could not reach the server. Please try again.",
    products: { education: "Education", career: "Career", freelancing: "Freelancing", kids: "Kids", languages: "Languages", communities: "Communities", ecosystem: "Ecosystem" } as Record<string, string>,
  },
  ar: {
    heading: "انضم إلى قائمة الانتظار",
    intro: (product: string) => `${product} غير متاح بعد. اترك بريدك الإلكتروني وسنخبرك عند افتتاحه.`,
    email: "البريد الإلكتروني",
    submit: "انضم إلى قائمة الانتظار",
    submitting: "جارٍ الإرسال…",
    successTitle: "أنت الآن في قائمة الانتظار",
    successBody: "احتفظ بهذا الرقم المرجعي:",
    successNote: "حُفظ بريدك في قائمة انتظار هذا المنتج فقط.",
    errorTitle: "تعذّرت إضافتك",
    required: "يرجى إدخال بريد إلكتروني صحيح.",
    offline: "تعذّر الاتصال. حاول مرة أخرى.",
    products: { education: "التعليم", career: "المسار المهني", freelancing: "العمل الحر", kids: "الأطفال", languages: "اللغات", communities: "المجتمعات", ecosystem: "المنظومة" } as Record<string, string>,
  },
} as const;

export function WaitlistForm({ locale, product }: { locale: Locale; product: Product }) {
  const L = t[locale];
  const [state, setState] = useState<FormState>({ kind: "idle" });
  const requirements = useLegalRequirements();
  // One idempotency key per form instance, so a double-click or a retry cannot double-submit.
  const idempotencyKey = useRef<string>(crypto.randomUUID());

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind === "submitting") return;

    const data = new FormData(event.currentTarget);
    const payload = {
      kind: "waitlist",
      email: String(data.get("email") ?? "").trim(),
      product,
      locale,
      marketingOptIn: data.get("marketingOptIn") === "on",
      // Same acceptance signals as the Contact form. The server decides from the
      // published state whether Terms are required and stamps its own version.
      structured: {
        termsPresented: requirements.terms.published,
        termsAccepted: data.get("terms") === "on",
        privacyAcknowledged: requirements.privacy.published && data.get("terms") === "on",
      },
    };

    setState({ kind: "submitting" });
    try {
      const response = await fetch("/api/v1/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey.current,
          "X-USAM-Locale": locale,
        },
        body: JSON.stringify(payload),
      });
      const json = (await response.json().catch(() => null)) as
        | { data?: { reference: string }; error?: { message: string } }
        | null;

      // 201 (new) and 200 (already on the list) both carry the reference.
      if (response.ok && json?.data?.reference) {
        setState({ kind: "success", reference: json.data.reference });
        return;
      }
      setState({ kind: "error", message: formErrorText(locale, response.status, json?.error?.message, L.required) });
    } catch {
      setState({ kind: "error", message: L.offline });
    }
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
        <p className="lead-note">{L.successNote}</p>
      </section>
    );
  }

  const submitting = state.kind === "submitting";

  return (
    <section className="lead-form">
      <h2>{L.heading}</h2>
      <p className="lead-intro">{L.intro(L.products[product] ?? product)}</p>
      {state.kind === "error" && (
        <p className="lead-error" role="alert">
          <strong>{L.errorTitle}:</strong> {isolateLtr(state.message)}
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <label>
          {L.email}
          <input name="email" type="email" required maxLength={254} autoComplete="email" dir="ltr" />
        </label>
        <AcceptanceFields locale={locale} requirements={requirements} />
        <button className="primary-button" type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? L.submitting : L.submit}
        </button>
      </form>
    </section>
  );
}
