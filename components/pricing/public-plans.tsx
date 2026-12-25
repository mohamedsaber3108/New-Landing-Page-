"use client";

// The pricing page once a product shows its prices. Everything here comes from the published catalogue.
// A product whose prices are still off keeps its plain card (components/package-cards.tsx).
import { useEffect, useMemo, useState } from "react";
import { pricingCopy } from "@/lib/copy/pricing";
import { FX_LINK } from "@/lib/pricing/fx-link";
import { writeRegionCookie } from "@/lib/pricing/region-cookie";
import { COUNTRIES, countryFromZone } from "@/lib/pricing/regions";
import type { PlansStart } from "@/lib/pricing/start";
import { BUNDLE, IN_BUNDLE, type Lang, type PlansView, type PlanView } from "@/lib/pricing/view";
import Link from "../nav-link";
import { PackageCards } from "../package-cards";
import { isFree, moneyText, PlanCard, type Interval } from "./plan-card";
import { PlanMatch } from "./plan-match";
import { PlanRequestForm } from "./plan-request-form";
import { PlanTable } from "./plan-table";

export type { PlansStart };
const IDS = [...IN_BUNDLE, "kids"];

async function load(country: string): Promise<PlansStart["views"] | null> {
  try {
    const [en, ar] = await Promise.all((["en", "ar"] as const).map(async (lang) => {
      const res = await fetch(`/api/v1/plans?region=${country}&lang=${lang}`);
      return res.ok ? ((await res.json()) as { data: { plans: PlansView | null } }).data.plans : null;
    }));
    return en && ar ? { en, ar } : null;
  } catch {
    return null;
  }
}

export function PublicPlans({ first, locale }: { first: PlansStart; locale: Lang }) {
  const C = pricingCopy[locale];
  const [views, setViews] = useState(first.views);
  const [productId, setProductId] = useState(first.product);
  const [interval, setPay] = useState<Interval>(first.interval);
  const [country, setCountry] = useState(first.views.en.region);
  const [state, setState] = useState<"" | "loading" | "failed">("");
  const [asked, setAsked] = useState<PlanView | null>(null);
  const view = views[locale];
  const product = view.products.find((p) => p.id === productId) ?? view.products[0];
  const names = useMemo(() => {
    const n = new Intl.DisplayNames([locale], { type: "region" });
    return COUNTRIES.map((c) => [c, n.of(c) ?? c] as const).sort((a, b) => a[1].localeCompare(b[1], locale));
  }, [locale]);

  // First visit: guess the country from the browser time zone. The visitor's own choice always wins.
  useEffect(() => {
    if (first.chosen) return;
    const guess = countryFromZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!guess || guess === first.views.en.region) return;
    let live = true;
    void load(guess).then((v) => { if (live && v) { setViews(v); setCountry(guess); } });
    return () => { live = false; };
  }, [first]);

  async function choose(next: string) {
    const old = country;
    setCountry(next);
    setState("loading");
    const v = await load(next);
    if (!v) { setCountry(old); setState("failed"); return; }
    setViews(v);
    setState("");
    writeRegionCookie(next);
  }
  const link = (p: string, i: Interval) => `/pricing?product=${p}&interval=${i}&country=${view.region}`;
  const go = (e: React.MouseEvent, url: string, change: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    window.history.replaceState(null, "", url);
    change();
  };
  const rate = view.tax.ratePercent === null ? null : `${view.tax.ratePercent}%`;
  const single = product.id === "education" || product.id === BUNDLE;
  const free = view.products.filter((p) => p.plans.some(isFree)).map((p) => p.name);
  const Q = C.faq;
  const faq = [
    view.products.some((p) => p.id !== BUNDLE) && Q.one, view.products.some((p) => p.id === "kids") && Q.kids,
    view.currency === "EGP" ? Q.currencyEg : Q.currency, view.tax.included ? Q.taxIn : Q.taxOut,
  ].filter((x) => x !== false);

  return (
    <div className="plans-page">
      <div className="plans-controls">
        <div className="plans-switch" role="group" aria-label={C.intervalAria}>
          {(["month", "year"] as const).map((i) => <a key={i} href={link(product.id, i)} aria-current={interval === i ? "true" : undefined} onClick={(e) => go(e, link(product.id, i), () => setPay(i))}>{i === "month" ? C.monthly : C.annual}</a>)}
        </div>
        <p className="plans-annual">{C.annualNote}</p>
        <form method="get" action="/pricing" className="plans-country">
          <input type="hidden" name="product" value={product.id} /><input type="hidden" name="interval" value={interval} />
          <label htmlFor="plans-country">{C.country}</label>
          <select id="plans-country" name="country" value={country} onChange={(e) => void choose(e.target.value)}>{names.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
          <noscript><button type="submit">{C.showCountry}</button></noscript>
        </form>
      </div>
      <p className="plans-state" role="status">{state === "loading" ? C.loading : state === "failed" ? C.failed : ""}</p>

      <nav className="plans-tabs" aria-label={C.products}>
        {view.products.map((p) => <a key={p.id} href={link(p.id, interval)} aria-current={p.id === product.id ? "true" : undefined} onClick={(e) => go(e, link(p.id, interval), () => { setProductId(p.id); setAsked(null); })}>{p.name}</a>)}
      </nav>
      <section aria-labelledby="plans-h" data-product={product.id} data-region={view.region}>
        <h2 id="plans-h">{C.plans(product.name)}</h2>
        {product.id === "kids" && <p>{C.kids}</p>}
        <ul className="plans-grid">{product.plans.map((x) => <PlanCard key={x.id} view={view} product={product} plan={x} interval={interval} locale={locale} onRequest={setAsked} />)}</ul>
        <p className="plans-small">{view.tax.included ? (rate ? C.taxInRate(rate) : C.taxIn) : rate ? C.taxOutRate(rate) : C.taxOut}{product.features.some((f) => f.id === "tokens") ? ` ${C.balance}` : ""}</p>
        {asked && <PlanRequestForm key={asked.id} product={product} plan={asked} interval={interval} country={view.region} locale={locale} onClose={() => setAsked(null)} />}
        <PlanTable key={product.id} product={product} locale={locale} />
      </section>
      <PlanMatch products={view.products} locale={locale} />

      {single && (view.courses.length > 0 || view.topUp) && (
        <section aria-labelledby="plans-courses">
          <h2 id="plans-courses">{C.courses}</h2>
          <p>{C.coursesNote}</p>
          <ul className="plans-courses">
            {view.courses.map((x) => <li key={x.id}><span>{C.levels[x.id] ?? x.id}</span><b><bdi>{moneyText(x.price, locale)}</bdi></b></li>)}
            {view.topUp && <li><span>{C.topUp(view.topUp.balance)}</span><b><bdi>{moneyText(view.topUp.price, locale)}</bdi></b></li>}
          </ul>
        </section>
      )}

      <section aria-labelledby="plans-faq" className="plans-faq">
        <h2 id="plans-faq">{C.faqTitle}</h2>
        {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        <details><summary>{Q.cancel[0]}</summary><p>{Q.cancel[1]} <Link href="/refunds">{C.refunds}</Link></p></details>
        {free.length > 0 && <details><summary>{Q.free[0]}</summary><p>{Q.free[1]} {free.join(locale === "ar" ? "، " : ", ")}.</p></details>}
      </section>
      {view.currency !== "EGP" && view.currency !== "USD" && <p className="plans-small"><a href={FX_LINK.href} target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">{FX_LINK.label}</a></p>}
      {IDS.some((id) => !view.products.some((p) => p.id === id)) && <PackageCards locale={locale} skip={view.products.map((p) => p.id)} />}
    </div>
  );
}
