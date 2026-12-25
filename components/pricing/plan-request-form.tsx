"use client";
import { useEffect, useRef, useState } from "react";
import { pricingCopy } from "@/lib/copy/pricing";
import { BUNDLE, type Lang, type PlanView, type ProductView } from "@/lib/pricing/view";
import { isolateLtr } from "../bidi";
import { newKeyBox, submitEnquiry, type SubmitResult } from "../enquiry-submit";
import { AcceptanceFields, useLegalRequirements } from "../legal-acceptance";
import type { Interval } from "./plan-card";

/** A short request for a plan that has no payment page yet. It charges nothing. */
export function PlanRequestForm({ product, plan, interval, country, locale, onClose }: { product: ProductView; plan: PlanView; interval: Interval; country: string; locale: Lang; onClose: () => void }) {
  const F = pricingCopy[locale].form;
  const requirements = useLegalRequirements();
  const [state, setState] = useState<SubmitResult | "idle" | "sending">("idle");
  const box = useRef(newKeyBox());
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  const name = `${product.name}${locale === "ar" ? "، " : ", "}${plan.name}`;

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const d = new FormData(e.currentTarget);
    setState("sending");
    setState(await submitEnquiry({
      fetchFn: (u, i) => fetch(u, i), box: box.current, locale, required: F.required, offline: F.offline,
      payload: {
        kind: "plan-request", name: String(d.get("name") ?? "").trim(), email: String(d.get("email") ?? "").trim(),
        product: product.id === BUNDLE ? "ecosystem" : product.id, plan: plan.id, interval, country, locale, marketingOptIn: d.get("marketingOptIn") === "on",
        structured: { termsPresented: requirements.terms.published, termsAccepted: d.get("terms") === "on", privacyAcknowledged: requirements.privacy.published && d.get("terms") === "on" },
      },
    }));
  }
  const result = typeof state === "object" ? state : null;
  return (
    <section className="lead-form plan-request" id="plan-request">
      <h2 ref={title} tabIndex={-1}>{F.title(name)}</h2>
      {result?.kind === "success" ? <p role="status"><bdi>{F.done(result.reference)}</bdi></p> : (
        <>
          <p className="lead-intro">{F.intro}</p>
          {result?.kind === "error" && <p className="lead-error" role="alert"><strong>{F.error}:</strong> {isolateLtr(result.message)}</p>}
          <form onSubmit={send} noValidate>
            <label>{F.name}<input name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
            <label>{F.email}<input name="email" type="email" required maxLength={254} autoComplete="email" dir="ltr" /></label>
            <AcceptanceFields locale={locale} requirements={requirements} />
            <button className="primary-button" type="submit" disabled={state === "sending"} aria-busy={state === "sending"}>{state === "sending" ? F.sending : F.send}</button>
          </form>
        </>
      )}
      <button type="button" className="quiet-button" onClick={onClose}>{F.close}</button>
    </section>
  );
}
