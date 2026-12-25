"use client";
import { ExternalLink } from "lucide-react";
import { pricingCopy } from "@/lib/copy/pricing";
import { planUrl } from "@/lib/packages";
import { formatMoney } from "@/lib/pricing/format";
import { BUNDLE, type Amount, type Lang, type PlansView, type PlanView, type ProductView } from "@/lib/pricing/view";

const SHOWN = 5;
export type Interval = "month" | "year";
export const moneyText = (a: Amount, lang: Lang) => `${a.approximate ? `${pricingCopy[lang].approx} ` : ""}${formatMoney(a.amount, a.currency, lang)}`;
export const isFree = (x: PlanView) => x.price?.month.amount === 0;

/** What the person can do comes first; the AI balance comes last. */
export function cardFeatures(p: ProductView, planId: string) {
  const on = p.features.filter((f) => f.values[planId]);
  const isBalance = (id: string) => id === "tokens" || id === "rollover";
  return [...on.filter((f) => !isBalance(f.id)).slice(0, SHOWN - 1), ...on.filter((f) => f.id === "tokens")].slice(0, SHOWN);
}

export function PlanCard({ view, product, plan, interval, locale, onRequest }: { view: PlansView; product: ProductView; plan: PlanView; interval: Interval; locale: Lang; onRequest: (plan: PlanView) => void }) {
  const C = pricingCopy[locale];
  if (!plan.price) return null;
  const price = plan.price[interval];
  const free = isFree(plan);
  const href = product.cta === "open_product" ? planUrl(product.pricingUrl, { plan: plan.id, interval, lang: locale }) : null;
  const label = plan.button ?? (free ? C.startFree : href ? C.choose(plan.name) : C.request);
  const features = cardFeatures(product, plan.id);
  return (
    <li className="plan-card" data-plan={plan.id} data-highlight={plan.highlight || undefined}>
      <h3>{plan.name}</h3>
      {plan.highlight && <p className="plan-best">{C.best}</p>}
      <p className="plan-summary">{plan.summary}</p>
      <p className="plan-price"><b><bdi>{moneyText(price, locale)}</bdi></b>{!free && <span> {interval === "year" ? C.perYear : C.perMonth}</span>}</p>
      <div className="plan-notes">
        {plan.offer && plan.before && <p>{plan.offer.label}. {C.was}: <s><bdi>{moneyText(plan.before[interval], locale)}</bdi></s>. {C.offerEnds(new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "long", timeZone: "Africa/Cairo" }).format(new Date(plan.offer.endsAt)))}</p>}
        {interval === "year" && !free && Math.round(plan.price.month.amount * 10) >= Math.round(price.amount) && <p>{C.yearSaves}</p>}
        {price.chargedAs && <p><bdi>{C.charged(formatMoney(price.chargedAs.amount, "USD", locale))}</bdi></p>}
        {product.id === BUNDLE && view.region === "EG" && view.showPerDay && interval === "month" && <p>{C.perDay(formatMoney(Math.round(price.amount / 30), price.currency, locale))}</p>}
        {plan.separate && <p>{C.separately(moneyText(plan.separate[interval], locale))}</p>}
      </div>
      {href
        ? <a className="primary-button plan-button" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label}${locale === "ar" ? "، " : ", "}${product.name} (${C.opensNew})`}>{label}<ExternalLink size={16} aria-hidden="true" /></a>
        : <button type="button" className="primary-button plan-button" onClick={() => onRequest(plan)}>{label}</button>}
      <ul>{features.map((f) => <li key={f.id}>{f.label}{typeof f.values[plan.id] === "string" && <>: <b><bdi>{f.values[plan.id]}</bdi></b></>}</li>)}</ul>
    </li>
  );
}
