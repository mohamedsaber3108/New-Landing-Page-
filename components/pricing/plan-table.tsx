"use client";
import { useId, useState } from "react";
import { pricingCopy } from "@/lib/copy/pricing";
import type { Lang, ProductView } from "@/lib/pricing/view";

/** Every proven row. A phone compares two plans at a time, chosen from two lists. */
export function PlanTable({ product, locale }: { product: ProductView; locale: Lang }) {
  const C = pricingCopy[locale];
  const ids = useId();
  const [pair, setPair] = useState<[number, number]>([0, Math.min(1, product.plans.length - 1)]);
  const at = pair.map((i) => Math.min(i, product.plans.length - 1));
  if (product.features.length === 0) return null;
  return (
    <details className="plan-compare">
      <summary>{C.compare}</summary>
      {product.plans.length > 2 && (
        <div className="plan-compare-pick">
          {([0, 1] as const).map((n) => (
            <label key={n} htmlFor={`${ids}-${n}`}>{C.comparePlans(n + 1)}
              <select id={`${ids}-${n}`} value={at[n]} onChange={(e) => setPair((old) => { const next: [number, number] = [...old]; next[n] = Number(e.target.value); return next; })}>
                {product.plans.map((x, i) => <option key={x.id} value={i}>{x.name}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      <table>
        <caption className="sr-only">{C.plans(product.name)}</caption>
        <thead><tr><th scope="col">{C.feature}</th>{product.plans.map((x, i) => <th scope="col" key={x.id} data-phone={at.includes(i) ? undefined : "off"}>{x.name}</th>)}</tr></thead>
        <tbody>
          {product.features.map((f) => (
            <tr key={f.id}><th scope="row">{f.label}</th>
              {product.plans.map((x, i) => { const v = f.values[x.id]; return <td key={x.id} data-phone={at.includes(i) ? undefined : "off"}>{v === true ? C.yes : v === false ? C.no : <bdi>{v}</bdi>}</td>; })}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
