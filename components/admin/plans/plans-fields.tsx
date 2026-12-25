"use client";

// Small controls of the plans screens: a pair of texts, a pair of prices, a list of countries, one feature value.
import { useState } from "react";
import type { PlansCopy } from "@/lib/admin/plans-copy";
import type { FeatureValue, Price } from "@/lib/pricing/schema";
import { VALUE_LABELS } from "@/lib/pricing/value-labels";
import type { AdminLocale } from "@/lib/admin/copy";
import { TextField } from "../ui/admin-form";

export type Both = { en: string; ar: string };

export function BothFields({ id, label, value, max, C, disabled, hint, onChange }: { id: string; label: string; value: Both; max: number; C: PlansCopy; disabled: boolean; hint?: string; onChange: (v: Both) => void }) {
  return (
    <div className="admin-plans-pair">
      <TextField id={`${id}-en`} label={`${label} (${C.english})`} hint={hint} value={value.en} maxLength={max} dir="ltr" lang="en" disabled={disabled} onChange={(e) => onChange({ ...value, en: e.target.value })} />
      <TextField id={`${id}-ar`} label={`${label} (${C.arabic})`} hint={hint} value={value.ar} maxLength={max} dir="rtl" lang="ar" disabled={disabled} onChange={(e) => onChange({ ...value, ar: e.target.value })} />
    </div>
  );
}

const toText = (minor: number | undefined) => (minor === undefined ? "" : String(minor / 100));
/** "7.99" -> 799. Empty -> null. Anything else -> undefined (not a price yet). */
export function toMinor(text: string): number | null | undefined {
  const t = text.trim();
  if (!t) return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : undefined;
}

/** One amount. The typed text stays as it is; the draft changes only when it is a real amount. */
export function MoneyField({ id, label, value, disabled, onChange }: { id: string; label: string; value: number | null; disabled: boolean; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(toText(value ?? undefined));
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); if (toMinor(text) !== value) setText(toText(value ?? undefined)); }
  return (
    <div className="admin-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} inputMode="decimal" dir="ltr" value={text} disabled={disabled} aria-invalid={toMinor(text) === undefined || undefined}
        onChange={(e) => { setText(e.target.value); const v = toMinor(e.target.value); if (v !== undefined) onChange(v); }} />
    </div>
  );
}

export function PriceFields({ id, name, value, disabled, C, onChange }: { id: string; name: string; value: Price | null; disabled: boolean; C: PlansCopy; onChange: (v: Price | null) => void }) {
  const set = (k: keyof Price, v: number | null) => {
    const next = { month: value?.month ?? null, year: value?.year ?? null, [k]: v };
    onChange(next.month === null && next.year === null ? null : { month: next.month ?? 0, year: next.year ?? 0 });
  };
  return (
    <div className="admin-plans-pair">
      <MoneyField id={`${id}-m`} label={`${name} (${C.month})`} value={value?.month ?? null} disabled={disabled} onChange={(v) => set("month", v)} />
      <MoneyField id={`${id}-y`} label={`${name} (${C.year})`} value={value?.year ?? null} disabled={disabled} onChange={(v) => set("year", v)} />
    </div>
  );
}

export function CountriesField({ id, value, C, disabled, onChange }: { id: string; value: "all" | string[]; C: PlansCopy; disabled: boolean; onChange: (v: "all" | string[]) => void }) {
  const [text, setText] = useState(value === "all" ? "" : value.join(" "));
  return (
    <>
      <div className="admin-field">
        <label htmlFor={id}>{C.soldIn}</label>
        <select id={id} value={value === "all" ? "all" : "some"} disabled={disabled} onChange={(e) => onChange(e.target.value === "all" ? "all" : codes(text))}>
          <option value="all">{C.everywhere}</option>
          <option value="some">{C.onlyIn}</option>
        </select>
      </div>
      {value !== "all" && <TextField id={`${id}-codes`} label={C.countryCodes} hint={C.countryHint} dir="ltr" value={text} disabled={disabled} onChange={(e) => { setText(e.target.value); onChange(codes(e.target.value)); }} />}
    </>
  );
}
const codes = (text: string) => text.toUpperCase().split(/[^A-Z]+/).filter(Boolean);

/** One cell: no, yes, a number, a ready text, or own text in both languages. */
export function ValueField({ id, label, value, C, locale, disabled, onChange }: { id: string; label: string; value: FeatureValue | undefined; C: PlansCopy; locale: AdminLocale; disabled: boolean; onChange: (v: FeatureValue) => void }) {
  const kind = value === undefined || value === false ? "no" : value === true ? "yes" : typeof value === "number" ? "number" : typeof value === "string" ? `code:${value}` : "text";
  const pick = (k: string) => onChange(k === "no" ? false : k === "yes" ? true : k === "number" ? (typeof value === "number" ? value : 1) : k === "text" ? { en: "", ar: "" } : k.slice(5));
  return (
    <div className="admin-plans-value">
      <select aria-label={label} value={kind} disabled={disabled} onChange={(e) => pick(e.target.value)}>
        <option value="no">{C.no}</option>
        <option value="yes">{C.yes}</option>
        <option value="number">{C.number}</option>
        {Object.entries(VALUE_LABELS).map(([k, t]) => <option key={k} value={`code:${k}`}>{t[locale]}</option>)}
        <option value="text">{C.ownText}</option>
      </select>
      {typeof value === "number" && <input id={id} type="number" min={0} max={1000000} step={1} aria-label={`${label}: ${C.number}`} value={value} disabled={disabled} onChange={(e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 0) onChange(n); }} />}
      {typeof value === "object" && (
        <>
          <input aria-label={`${label}: ${C.english}`} dir="ltr" lang="en" maxLength={60} value={value.en} disabled={disabled} onChange={(e) => onChange({ ...value, en: e.target.value })} />
          <input aria-label={`${label}: ${C.arabic}`} dir="rtl" lang="ar" maxLength={60} value={value.ar} disabled={disabled} onChange={(e) => onChange({ ...value, ar: e.target.value })} />
        </>
      )}
    </div>
  );
}
