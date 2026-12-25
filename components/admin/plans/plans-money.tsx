"use client";

// Exchange rates, tax by country, single course prices and the balance top-up.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import type { PlansCopy } from "@/lib/admin/plans-copy";
import { COUNTRIES } from "@/lib/pricing/regions";
import type { Catalogue } from "@/lib/pricing/schema";
import { AdminButton } from "../ui/admin-button";
import { CheckboxField, DateField, SelectField, TextField } from "../ui/admin-form";
import { AdminTime } from "../ui/admin-time";
import { MoneyField } from "./plans-fields";
import { loadFx, sendFx, type FxData } from "./plans-api";
import type { Edit } from "./plans-product";

export function countryName(code: string, locale: AdminLocale): string {
  return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
}
export const countryOptions = (locale: AdminLocale) => COUNTRIES.map((c) => [c, countryName(c, locale)] as const).sort((a, b) => a[1].localeCompare(b[1], locale));

export function PlansMoney({ doc, C, locale, canEdit, canPublish, edit, onStepUp, onEnd }: {
  doc: Catalogue; C: PlansCopy; locale: AdminLocale; canEdit: boolean; canPublish: boolean; edit: Edit; onStepUp: (retry: () => void) => void; onEnd: () => void;
}) {
  const ids = useId();
  const [fx, setFx] = useState<FxData | "failed" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [currency, setCurrency] = useState("");
  const [rate, setRate] = useState("");
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; }, [onEnd]);
  const take = useCallback((r: FxData | "failed" | "ended") => { if (r === "ended") end.current(); else setFx(r); }, []);
  useEffect(() => { let live = true; void loadFx().then((r) => { if (live) take(r); }); return () => { live = false; }; }, [take]);

  async function go(body: Record<string, unknown>, retried = false): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNote("");
    const r = await sendFx({ ...body, reason: `${C.ratesTitle}: ${String(body.action)}` });
    setBusy(false);
    if (r.kind === "ended") { onEnd(); return; }
    if (r.kind === "stepup" && !retried) { onStepUp(() => void go(body, true)); return; }
    setNote(r.kind === "ok" ? C.refreshed : C.ratesFailed);
    if (r.kind === "ok") { setRate(""); void loadFx().then(take); }
  }
  const off = !canEdit;
  const perUsd = Number(rate);

  return (
    <div>
      <h3>{C.ratesTitle}</h3>
      <p>{C.rule}</p>
      {fx === null ? <p role="status">{C.loading}</p> : fx === "failed" ? <p role="alert">{C.failed}</p> : (
        <>
          <p>{fx.fresh ? C.ratesFresh : fx.updatedAt ? C.ratesOld : C.ratesNone}</p>
          <dl className="admin-lead-facts">
            <dt>{C.ratesUpdated}</dt><dd>{fx.updatedAt ? <AdminTime iso={fx.updatedAt} locale={locale} /> : C.none}{` · ${C.ratesCount(fx.count)}`}</dd>
            <dt>{C.source}</dt><dd dir="ltr">{fx.source}</dd>
          </dl>
          {fx.attention.length > 0 && (
            <>
              <h4>{C.ratesAttention}</h4>
              <ul>{fx.attention.map((a) => <li key={a.currency}>{C.ratesMove(a.currency, a.now === null ? C.none : String(a.now), String(a.offered))} {canPublish && <AdminButton variant="secondary" disabled={busy} onClick={() => void go({ action: "auto", currency: a.currency })}>{C.accept}</AdminButton>}</li>)}</ul>
            </>
          )}
          {fx.manual.length > 0 && (
            <>
              <h4>{C.manualList}</h4>
              <ul>{fx.manual.map((m) => <li key={m.currency}><bdi>{`${m.currency}: ${m.perUsd}`}</bdi> {canPublish && <AdminButton variant="secondary" disabled={busy} onClick={() => void go({ action: "auto", currency: m.currency })}>{C.backToAuto}</AdminButton>}</li>)}</ul>
            </>
          )}
          {canPublish && (
            <>
              <div className="admin-actions"><AdminButton variant="secondary" disabled={busy} onClick={() => void go({ action: "refresh" })}>{C.refresh}</AdminButton></div>
              <h4>{C.manualTitle}</h4>
              <p className="admin-hint">{C.manualHint}</p>
              <div className="admin-plans-pair">
                <SelectField id={`${ids}-cur`} label={C.currency} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="">{C.none}</option>
                  {fx.currencies.map((c) => <option key={c} value={c}>{c}</option>)}
                </SelectField>
                <TextField id={`${ids}-rate`} label={C.perUsd} inputMode="decimal" dir="ltr" value={rate} onChange={(e) => setRate(e.target.value)} />
              </div>
              <div className="admin-actions"><AdminButton variant="secondary" disabled={busy || !currency || !(perUsd > 0)} onClick={() => void go({ action: "manual", currency, perUsd })}>{C.setManual}</AdminButton></div>
            </>
          )}
        </>
      )}
      <p className="admin-status" role="status">{note}</p>

      <SelectField id={`${ids}-def`} label={C.defaultRegion} value={doc.settings.defaultRegion} disabled={off} onChange={(e) => edit((c) => { c.settings.defaultRegion = e.target.value; })}>
        {countryOptions(locale).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
      </SelectField>

      <h3>{C.coursesTitle}</h3>
      <p className="admin-hint">{C.coursesHint}</p>
      {doc.singleCourse.levels.map((l, i) => (
        <div className="admin-plans-pair" key={l.id}>
          <MoneyField id={`${ids}-${l.id}-u`} label={`${C.levels[l.id]}: ${C.usd}`} value={l.usd} disabled={off} onChange={(v) => { if (v !== null) edit((c) => { c.singleCourse.levels[i].usd = v; }); }} />
          <MoneyField id={`${ids}-${l.id}-e`} label={`${C.levels[l.id]}: ${C.egp}`} value={l.egp} disabled={off} onChange={(v) => { if (v !== null) edit((c) => { c.singleCourse.levels[i].egp = v; }); }} />
        </div>
      ))}
      <CheckboxField id={`${ids}-sc`} label={C.showCourses} checked={doc.singleCourse.visible} disabled={off} onChange={(e) => edit((c) => { c.singleCourse.visible = e.target.checked; })} />

      <h3>{C.topUpTitle}</h3>
      <div className="admin-plans-pair">
        <MoneyField id={`${ids}-tu`} label={C.usd} value={doc.topUp.usd} disabled={off} onChange={(v) => edit((c) => { c.topUp.usd = v; })} />
        <MoneyField id={`${ids}-te`} label={C.egp} value={doc.topUp.egp} disabled={off} onChange={(v) => edit((c) => { c.topUp.egp = v; })} />
      </div>
      <CheckboxField id={`${ids}-tv`} label={C.showTopUp} checked={doc.topUp.visible} disabled={off} onChange={(e) => edit((c) => { c.topUp.visible = e.target.checked; })} />

      <h3>{C.taxTitle}</h3>
      <p className="admin-hint">{C.taxHint}</p>
      {doc.taxes.map((t, i) => (
        <details key={t.country} className="admin-plans-tax">
          <summary>{countryName(t.country, locale)} · {t.ratePercent}% · {t.verifiedOn ? C.ok : C.notYet}</summary>
          <div className="admin-plans-pair">
            <TextField id={`${ids}-t${i}-r`} label={C.rate} type="number" min={0} max={50} step="0.1" value={t.ratePercent} disabled={off} onChange={(e) => edit((c) => { c.taxes[i].ratePercent = Number(e.target.value); })} />
            <SelectField id={`${ids}-t${i}-m`} label={C.mode} value={t.mode} disabled={off} onChange={(e) => edit((c) => { c.taxes[i].mode = e.target.value as typeof t.mode; })}>
              <option value="included">{C.included}</option>
              <option value="added">{C.added}</option>
            </SelectField>
            <TextField id={`${ids}-t${i}-s`} label={C.taxSource} dir="auto" maxLength={200} value={t.source} disabled={off} onChange={(e) => edit((c) => { c.taxes[i].source = e.target.value; })} />
            <DateField id={`${ids}-t${i}-d`} label={C.verifiedOn} value={t.verifiedOn ?? ""} disabled={off} onChange={(e) => edit((c) => { c.taxes[i].verifiedOn = e.target.value || null; })} />
          </div>
        </details>
      ))}
      {canEdit && (
        <SelectField id={`${ids}-ta`} label={C.addTax} value="" onChange={(e) => { const country = e.target.value; if (country) edit((c) => { c.taxes.push({ country, ratePercent: 0, mode: "added", source: "", verifiedOn: null }); }); }}>
          <option value="">{C.none}</option>
          {countryOptions(locale).filter(([c]) => !doc.taxes.some((t) => t.country === c)).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </SelectField>
      )}
    </div>
  );
}
