"use client";

// One product: its plans side by side, the features as rows, and what must be ready before its prices show.
import { useId, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import type { PlansCopy } from "@/lib/admin/plans-copy";
import type { Warning } from "@/lib/pricing/checks";
import type { PreflightLine } from "@/lib/pricing/preflight";
import { priceKey, type Catalogue, type Plan, type Product } from "@/lib/pricing/schema";
import { AdminButton } from "../ui/admin-button";
import { CheckboxField, SelectField, Switch, TextField } from "../ui/admin-form";
import { StatusBadge } from "../ui/admin-status-badge";
import { BothFields, CountriesField, PriceFields, ValueField } from "./plans-fields";

export type Edit = (change: (c: Catalogue) => void) => void;
const TONE = { live: "done", confirm: "waiting", hold: "failed" } as const;
const freeId = (base: string, used: string[]) => { let n = 2; let id = base; while (used.includes(id)) id = `${base}-${n++}`; return id; };
function swap<T>(list: T[], i: number, by: number) { const j = i + by; if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]]; }

export function PlansProduct({ product, isNew, C, locale, canEdit, canPublish, warnings, preflight, onCheck, busy, edit }: {
  product: Product; isNew: (kind: "plans" | "features", id: string) => boolean; C: PlansCopy; locale: AdminLocale; canEdit: boolean; canPublish: boolean; warnings: Warning[]; preflight: PreflightLine[]; onCheck: () => void; busy: boolean; edit: Edit;
}) {
  const ids = useId();
  const [phonePlan, setPhonePlan] = useState(product.plans[0].id);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const off = !canEdit;
  const mine = (change: (p: Product) => void) => edit((c) => { const p = c.products.find((x) => x.id === product.id); if (p) change(p); });
  const onPlan = (id: string, change: (x: Plan) => void) => mine((p) => { const x = p.plans.find((y) => y.id === id); if (x) change(x); });
  const shownPlan = product.plans.some((p) => p.id === phonePlan) ? phonePlan : product.plans[0].id;
  const ready = preflight.length > 0 && preflight.every((l) => l.ok);
  const colon = locale === "ar" ? "، " : ", ";

  return (
    <div className="admin-plans-product">
      <div className="admin-plans-phone-pick">
        <SelectField id={`${ids}-pp`} label={C.plan} value={shownPlan} onChange={(e) => setPhonePlan(e.target.value)}>
          {product.plans.map((x) => <option key={x.id} value={x.id}>{x.name[locale]}</option>)}
        </SelectField>
      </div>

      <h3>{C.prices}</h3>
      <p className="admin-hint">{C.priceHint}</p>
      <div className="admin-plans-cards">
        {product.plans.map((x, i) => (
          <section key={x.id} className="admin-plans-card" data-phone={x.id === shownPlan ? "on" : "off"} aria-label={x.name[locale]}>
            <h4>{x.name[locale]} {!x.visible && <StatusBadge tone="failed">{C.notPublic}</StatusBadge>}</h4>
            <PriceFields id={`${ids}-${x.id}-usd`} name={C.usd} value={x.price.usd} disabled={off} C={C} onChange={(v) => onPlan(x.id, (y) => { y.price.usd = v; })} />
            <PriceFields id={`${ids}-${x.id}-egp`} name={C.egp} value={x.price.egp} disabled={off} C={C} onChange={(v) => onPlan(x.id, (y) => { y.price.egp = v; })} />
            {warnings.filter((w) => w.plan === x.id).map((w) => <p key={w.code + (w.detail ?? "")} className="admin-plans-warning">{C.warnings[w.code]}{w.code === "limit_smaller" ? ` (${product.features.find((f) => f.id === w.detail)?.label[locale] ?? w.detail})` : ""}</p>)}
            <details>
              <summary>{C.planDetails(x.name[locale])}</summary>
              <BothFields id={`${ids}-${x.id}-n`} label={C.name} value={x.name} max={40} C={C} disabled={off} onChange={(v) => onPlan(x.id, (y) => { y.name = v; })} />
              <BothFields id={`${ids}-${x.id}-s`} label={C.summary} value={x.summary} max={160} C={C} disabled={off} onChange={(v) => onPlan(x.id, (y) => { y.summary = v; })} />
              <BothFields id={`${ids}-${x.id}-b`} label={C.button} hint={C.buttonHint} value={x.button ?? { en: "", ar: "" }} max={40} C={C} disabled={off} onChange={(v) => onPlan(x.id, (y) => { y.button = v.en || v.ar ? v : null; })} />
              <CheckboxField id={`${ids}-${x.id}-v`} label={C.visible} checked={x.visible} disabled={off} onChange={(e) => onPlan(x.id, (y) => { y.visible = e.target.checked; })} />
              <CheckboxField id={`${ids}-${x.id}-h`} label={C.highlight} checked={x.highlight} disabled={off} onChange={(e) => mine((p) => { for (const y of p.plans) y.highlight = y.id === x.id ? e.target.checked : false; })} />
              <CountriesField id={`${ids}-${x.id}-c`} value={x.countries} C={C} disabled={off} onChange={(v) => onPlan(x.id, (y) => { y.countries = v; })} />
              <OfferFields id={`${ids}-${x.id}-o`} plan={x} C={C} disabled={off} onPlan={(f) => onPlan(x.id, f)} />
              {canEdit && (
                <div className="admin-actions">
                  <AdminButton variant="secondary" disabled={i === 0} onClick={() => mine((p) => swap(p.plans, i, -1))}>{C.moveUp(x.name[locale])}</AdminButton>
                  <AdminButton variant="secondary" disabled={i === product.plans.length - 1} onClick={() => mine((p) => swap(p.plans, i, 1))}>{C.moveDown(x.name[locale])}</AdminButton>
                  <AdminButton variant="secondary" onClick={() => mine((p) => {
                    const id = freeId(`${x.id}-copy`, p.plans.map((y) => y.id));
                    p.plans.splice(i + 1, 0, { ...structuredClone(x), id, name: { en: `${x.name.en} copy`.slice(0, 40), ar: `نسخة ${x.name.ar}`.slice(0, 40) }, highlight: false, visible: false, offer: null });
                    for (const f of p.features) if (x.id in f.values) f.values[id] = structuredClone(f.values[x.id]);
                  })}>{C.copyPlan}</AdminButton>
                  {isNew("plans", x.id) && product.plans.length > 1 && <AdminButton variant="secondary" onClick={() => mine((p) => { p.plans = p.plans.filter((y) => y.id !== x.id); for (const f of p.features) delete f.values[x.id]; })}>{C.removePlan}</AdminButton>}
                </div>
              )}
            </details>
          </section>
        ))}
      </div>

      <h3>{C.features}</h3>
      <div className="admin-plans-scroll" role="region" aria-label={C.features} tabIndex={0}>
        <table className="admin-table admin-plans-table">
          <caption className="sr-only">{C.features}</caption>
          <thead><tr><th scope="col">{C.feature}</th>{product.plans.map((x) => <th scope="col" key={x.id} data-phone={x.id === shownPlan ? "on" : "off"}>{x.name[locale]}</th>)}<th scope="col">{C.statusLabel}</th></tr></thead>
          <tbody>
            {product.features.map((f, i) => {
              const change = (g: (x: Product["features"][number]) => void) => mine((p) => { const x = p.features.find((y) => y.id === f.id); if (x) g(x); });
              return [
                <tr key={f.id} data-hidden={f.visible ? undefined : ""}>
                  <th scope="row"><button type="button" className="admin-plans-row" aria-expanded={openRow === f.id} aria-label={C.editRow(f.label[locale])} onClick={() => setOpenRow(openRow === f.id ? null : f.id)}>{f.label[locale]}</button></th>
                  {product.plans.map((x) => <td key={x.id} data-phone={x.id === shownPlan ? "on" : "off"}><ValueField id={`${ids}-${f.id}-${x.id}`} label={C.valueOf(f.label[locale], x.name[locale])} value={f.values[x.id]} C={C} locale={locale} disabled={off} onChange={(v) => change((y) => { y.values[x.id] = v; })} /></td>)}
                  <td><StatusBadge tone={TONE[f.status]}>{f.visible ? C.status[f.status] : C.notPublic}</StatusBadge></td>
                </tr>,
                openRow === f.id && (
                  <tr key={`${f.id}-more`}>
                    <td colSpan={product.plans.length + 2}>
                      <BothFields id={`${ids}-${f.id}-l`} label={C.name} value={f.label} max={120} C={C} disabled={off} onChange={(v) => change((y) => { y.label = v; })} />
                      <SelectField id={`${ids}-${f.id}-st`} label={C.statusLabel} value={f.status} disabled={off || (f.status === "hold" && !canPublish)} hint={f.status === "hold" && !canPublish ? C.ownerOnly : undefined} onChange={(e) => change((y) => { y.status = e.target.value as typeof f.status; })}>
                        {(["live", "confirm", "hold"] as const).map((s) => <option key={s} value={s}>{C.status[s]}</option>)}
                      </SelectField>
                      <TextField id={`${ids}-${f.id}-e`} label={C.proof} hint={C.proofHint} dir="auto" maxLength={300} value={f.evidence} disabled={off} onChange={(e) => change((y) => { y.evidence = e.target.value; })} />
                      <CheckboxField id={`${ids}-${f.id}-v`} label={C.visible} checked={f.visible} disabled={off} onChange={(e) => change((y) => { y.visible = e.target.checked; })} />
                      {canEdit && (
                        <div className="admin-actions">
                          <AdminButton variant="secondary" disabled={i === 0} onClick={() => mine((p) => swap(p.features, i, -1))}>{C.moveUp(f.label[locale])}</AdminButton>
                          <AdminButton variant="secondary" disabled={i === product.features.length - 1} onClick={() => mine((p) => swap(p.features, i, 1))}>{C.moveDown(f.label[locale])}</AdminButton>
                          {isNew("features", f.id) && <AdminButton variant="secondary" onClick={() => mine((p) => { p.features = p.features.filter((y) => y.id !== f.id); })}>{C.remove(f.label[locale])}</AdminButton>}
                        </div>
                      )}
                    </td>
                  </tr>
                ),
              ];
            })}
          </tbody>
        </table>
      </div>
      {canEdit && (
        <div className="admin-actions">
          <AdminButton variant="secondary" onClick={() => {
            const id = freeId("feature", product.features.map((f) => f.id));
            mine((p) => { p.features.push({ id, label: { en: "New feature", ar: "ميزة جديدة" }, values: Object.fromEntries(p.plans.map((x) => [x.id, true])), visible: true, status: "confirm", evidence: "" }); });
            setOpenRow(id);
          }}>{C.addFeature}</AdminButton>
        </div>
      )}

      <h3>{C.settings}</h3>
      <BothFields id={`${ids}-pn`} label={C.name} value={product.name} max={60} C={C} disabled={off} onChange={(v) => mine((p) => { p.name = v; })} />
      <SelectField id={`${ids}-cta`} label={C.cta} value={product.cta} disabled={off} onChange={(e) => mine((p) => { p.cta = e.target.value as Product["cta"]; })}>
        {(["open_product", "request", "checkout"] as const).map((k) => <option key={k} value={k} disabled={k === "checkout"}>{C.ctas[k]}</option>)}
      </SelectField>
      <TextField id={`${ids}-url`} label={C.pricingUrl} type="url" dir="ltr" value={product.pricingUrl ?? ""} disabled={off} onChange={(e) => mine((p) => { p.pricingUrl = e.target.value || null; })} />
      <CheckboxField id={`${ids}-vis`} label={`${C.visible}${colon}${product.name[locale]}`} checked={product.visible} disabled={off} onChange={(e) => mine((p) => { p.visible = e.target.checked; })} />
      <TextField id={`${ids}-su`} label={C.siteUrl} type="url" dir="ltr" value={product.siteCheck?.url ?? product.pricingUrl ?? ""} disabled={off} onChange={(e) => mine((p) => { p.siteCheck = { url: e.target.value, key: "" }; })} />
      <CheckboxField id={`${ids}-sc`} label={C.siteChecked} hint={C.siteCheckedHint} checked={product.siteCheck?.key === priceKey(product)} disabled={off}
        onChange={(e) => mine((p) => { p.siteCheck = e.target.checked ? { url: p.siteCheck?.url || p.pricingUrl || "", key: priceKey(p) } : null; })} />

      <h3>{C.preflightTitle}</h3>
      <ul className="admin-plans-preflight">
        {preflight.map((l) => <li key={l.id}><StatusBadge tone={l.ok ? "done" : "waiting"}>{l.ok ? C.ok : C.notYet}</StatusBadge> {C.preflight[l.id]}{l.detail ? ` (${product.plans.find((x) => x.id === l.detail)?.name[locale] ?? l.detail})` : ""}</li>)}
      </ul>
      <div className="admin-actions"><AdminButton variant="secondary" disabled={busy} onClick={onCheck}>{C.checkButtons}</AdminButton></div>
      <p className="admin-hint">{C.checkButtonsHint}</p>
      <Switch id={`${ids}-pub`} label={C.showPrices} hint={canPublish ? C.showPricesHint : C.ownerOnly} checked={product.pricesPublic} disabled={!canPublish || (!product.pricesPublic && !ready)} onText={C.isPublic} offText={C.notPublic} onChange={(v) => mine((p) => { p.pricesPublic = v; })} />
    </div>
  );
}

function OfferFields({ id, plan, C, disabled, onPlan }: { id: string; plan: Plan; C: PlansCopy; disabled: boolean; onPlan: (f: (x: Plan) => void) => void }) {
  const o = plan.offer;
  if (!o) return disabled ? null : (
    <div className="admin-actions">
      <AdminButton variant="secondary" onClick={() => onPlan((x) => { x.offer = { id: `offer-${Date.now().toString(36)}`, label: { en: "", ar: "" }, start: "", end: "", countries: "all", percent: 10, price: null }; })}>{C.addOffer}</AdminButton>
    </div>
  );
  const set = (f: (y: NonNullable<Plan["offer"]>) => void) => onPlan((x) => { if (x.offer) f(x.offer); });
  return (
    <fieldset className="admin-plans-offer">
      <legend>{C.offer}</legend>
      <p className="admin-hint">{C.offerHint}</p>
      <BothFields id={`${id}-l`} label={C.offerLabel} value={o.label} max={80} C={C} disabled={disabled} onChange={(v) => set((y) => { y.label = v; })} />
      <TextField id={`${id}-id`} label={C.offerId} dir="ltr" value={o.id} maxLength={40} disabled={disabled} onChange={(e) => set((y) => { y.id = e.target.value; })} />
      <div className="admin-plans-pair">
        <TextField id={`${id}-s`} label={C.offerStart} type="datetime-local" value={o.start} disabled={disabled} onChange={(e) => set((y) => { y.start = e.target.value; })} />
        <TextField id={`${id}-e`} label={C.offerEnd} type="datetime-local" value={o.end} disabled={disabled} onChange={(e) => set((y) => { y.end = e.target.value; })} />
      </div>
      <TextField id={`${id}-p`} label={C.offerPercent} hint={C.offerFixed} type="number" min={1} max={90} value={o.percent ?? ""} disabled={disabled}
        onChange={(e) => set((y) => { const n = Number(e.target.value); if (e.target.value && Number.isInteger(n)) { y.percent = n; y.price = null; } else { y.percent = null; y.price = structuredClone(plan.price); } })} />
      {o.price && (
        <>
          <PriceFields id={`${id}-usd`} name={C.usd} value={o.price.usd} disabled={disabled} C={C} onChange={(v) => set((y) => { if (y.price) y.price.usd = v; })} />
          <PriceFields id={`${id}-egp`} name={C.egp} value={o.price.egp} disabled={disabled} C={C} onChange={(v) => set((y) => { if (y.price) y.price.egp = v; })} />
        </>
      )}
      <CountriesField id={`${id}-c`} value={o.countries} C={C} disabled={disabled} onChange={(v) => set((y) => { y.countries = v; })} />
      {!disabled && <div className="admin-actions"><AdminButton variant="secondary" onClick={() => onPlan((x) => { x.offer = null; })}>{C.removeOffer}</AdminButton></div>}
    </fieldset>
  );
}
