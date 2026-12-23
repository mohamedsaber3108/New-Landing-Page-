"use client";

// Search box, filters and the chips of the filters that are on. Filters (never the search text, which can
// hold a person's name) live in the address as ?status=new, so a link keeps them; useUrlFilters does that.
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import type { AdminLocale } from "@/lib/admin/copy";
import { uiCopy } from "@/lib/admin/ui-copy";
import { AdminButton } from "./admin-button";
import { SelectField, TextField } from "./admin-form";

export type FilterDef = { key: string; label: string; options: { value: string; label: string }[] };

/** Filter values kept in the query string. Only keys in `keys` are read or written; values are short fixed words. */
export function useUrlFilters(keys: readonly string[]): [Record<string, string>, (key: string, value: string) => void, () => void] {
  const read = useCallback((): Record<string, string> => {
    const q = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
    return Object.fromEntries(keys.map((k) => [k, (q.get(k) ?? "").slice(0, 40)]));
  }, [keys]);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(keys.map((k) => [k, ""])));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(read());
    const onPop = () => setValues(read());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [read]);
  const write = useCallback((next: Record<string, string>) => {
    const q = new URLSearchParams(window.location.search);
    for (const k of keys) { if (next[k]) q.set(k, next[k]); else q.delete(k); }
    const qs = q.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
    setValues(next);
  }, [keys]);
  const set = useCallback((key: string, value: string) => write({ ...read(), [key]: value }), [read, write]);
  const clear = useCallback(() => write(Object.fromEntries(keys.map((k) => [k, ""]))), [keys, write]);
  return [values, set, clear];
}

export function FilterBar({ id, locale, search, onSearch, filters, values, onChange, onClear }: {
  id: string; locale: AdminLocale; search?: string; onSearch?: (value: string) => void;
  filters: FilterDef[]; values: Record<string, string>; onChange: (key: string, value: string) => void; onClear: () => void;
}) {
  const u = uiCopy[locale];
  const active = filters.filter((f) => values[f.key]);
  return (
    <div className="admin-filterbar" role="search" aria-label={u.filters}>
      <div className="admin-filterbar-row">
        {onSearch && <TextField id={`${id}-q`} label={u.search} type="search" value={search ?? ""} onChange={(e) => onSearch(e.target.value)} />}
        {filters.map((f) => (
          <SelectField key={f.key} id={`${id}-${f.key}`} label={f.label} value={values[f.key] ?? ""} onChange={(e) => onChange(f.key, e.target.value)}>
            <option value="">{u.all}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </SelectField>
        ))}
      </div>
      {(active.length > 0 || (search ?? "") !== "") && (
        <ul className="admin-chips" role="list">
          {active.map((f) => {
            const name = `${f.label}: ${f.options.find((o) => o.value === values[f.key])?.label ?? values[f.key]}`;
            return (
              <li key={f.key} className="admin-chip">
                <span>{name}</span>
                <button type="button" className="admin-chip-x" aria-label={u.removeFilter(name)} onClick={() => onChange(f.key, "")}><X size={14} aria-hidden="true" /></button>
              </li>
            );
          })}
          <li><AdminButton variant="link" onClick={() => { onClear(); onSearch?.(""); }}>{u.clearFilters}</AdminButton></li>
        </ul>
      )}
    </div>
  );
}
