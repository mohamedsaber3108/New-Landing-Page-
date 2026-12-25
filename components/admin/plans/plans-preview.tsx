"use client";

// The saved draft (or an old version) as a visitor from one country sees it. Staff only.
import { useEffect, useId, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import type { PlansCopy } from "@/lib/admin/plans-copy";
import { formatMoney } from "@/lib/pricing/format";
import type { Amount, PlansView } from "@/lib/pricing/view";
import { SelectField } from "../ui/admin-form";
import { countryOptions } from "./plans-money";
import { loadPreview } from "./plans-api";

export function PlansPreview({ C, locale, version, onEnd }: { C: PlansCopy; locale: AdminLocale; version: number | null; onEnd: () => void }) {
  const ids = useId();
  const [region, setRegion] = useState("EG");
  const [lang, setLang] = useState<AdminLocale>(locale);
  const [view, setView] = useState<PlansView | "failed" | null>(null);
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; }, [onEnd]);
  useEffect(() => {
    let live = true;
    void loadPreview(region, lang, version).then((r) => { if (!live) return; if (r === "ended") end.current(); else setView(r === "failed" ? "failed" : r.view); });
    return () => { live = false; };
  }, [region, lang, version]);
  const money = (a: Amount) => `${a.approximate ? `${C.approx} ` : ""}${formatMoney(a.amount, a.currency, lang)}`;
  return (
    <div>
      <p>{C.previewIntro}</p>
      <div className="admin-plans-pair">
        <SelectField id={`${ids}-r`} label={C.previewCountry} value={region} onChange={(e) => setRegion(e.target.value)}>{countryOptions(locale).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</SelectField>
        <SelectField id={`${ids}-l`} label={C.previewLang} value={lang} onChange={(e) => setLang(e.target.value as AdminLocale)}><option value="ar">{C.arabic}</option><option value="en">{C.english}</option></SelectField>
      </div>
      {view === null ? <p role="status">{C.loading}</p> : view === "failed" ? <p role="alert">{C.failed}</p> : view.products.length === 0 ? <p>{C.notSold}</p> : (
        <div data-preview-region={view.region}>
          <p>{view.tax.included ? C.taxIn : C.taxOut}{view.tax.ratePercent ? ` ${view.tax.ratePercent}%` : ""}</p>
          {view.products.map((p) => (
            <section key={p.id} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} data-preview-product={p.id}>
              <h3>{p.name}</h3>
              <div className="admin-plans-scroll" role="region" aria-label={p.name} tabIndex={0}>
                <table className="admin-table">
                  <caption className="sr-only">{p.name}</caption>
                  <thead><tr><td />{p.plans.map((x) => <th scope="col" key={x.id}>{x.name}</th>)}</tr></thead>
                  <tbody>
                    {(["month", "year"] as const).map((k) => (
                      <tr key={k}><th scope="row">{k === "month" ? C.month : C.year}</th>
                        {p.plans.map((x) => <td key={x.id}>{x.price && <><b><bdi>{money(x.price[k])}</bdi></b>{x.price[k].chargedAs && <small> <bdi>{C.charged(formatMoney(x.price[k].chargedAs!.amount, "USD", lang))}</bdi></small>}{x.before && <small> {C.was} <bdi>{money(x.before[k])}</bdi></small>}</>}</td>)}
                      </tr>
                    ))}
                    {p.features.map((f) => <tr key={f.id}><th scope="row">{f.label}</th>{p.plans.map((x) => { const v = f.values[x.id]; return <td key={x.id}>{v === true ? C.yes : v === false ? C.no : v}</td>; })}</tr>)}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
