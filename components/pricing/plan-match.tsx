"use client";
import { useId, useState } from "react";
import { pricingCopy } from "@/lib/copy/pricing";
import { matchPlan, type MatchNeed } from "@/lib/pricing/match";
import { BUNDLE, type Lang, type ProductView } from "@/lib/pricing/view";
import { isFree, moneyText } from "./plan-card";

/** Three questions and one honest answer. Nothing leaves the browser. */
export function PlanMatch({ products, locale }: { products: ProductView[]; locale: Lang }) {
  const C = pricingCopy[locale];
  const M = C.match;
  const ids = useId();
  const single = products.filter((p) => p.id !== BUNDLE);
  const [need, setNeed] = useState<MatchNeed>({ product: single[0]?.id ?? "", goals: "one", time: "regular" });
  const [shown, setShown] = useState(false);
  if (single.length === 0) return null;
  const answer = shown ? matchPlan(products, need) : null;
  const set = (part: Partial<MatchNeed>) => { setNeed((old) => ({ ...old, ...part })); setShown(false); };
  return (
    <section className="plan-match" aria-labelledby={`${ids}-t`}>
      <h2 id={`${ids}-t`}>{M.title}</h2>
      <p>{M.intro}</p>
      <form onSubmit={(e) => { e.preventDefault(); setShown(true); }}>
        <label htmlFor={`${ids}-p`}>{M.first}<select id={`${ids}-p`} value={need.product} onChange={(e) => set({ product: e.target.value })}>{single.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label htmlFor={`${ids}-g`}>{M.goals}<select id={`${ids}-g`} value={need.goals} onChange={(e) => set({ goals: e.target.value as MatchNeed["goals"] })}>{(["one", "same", "many"] as const).map((k) => <option key={k} value={k}>{M.goalsList[k]}</option>)}</select></label>
        <label htmlFor={`${ids}-w`}>{M.time}<select id={`${ids}-w`} value={need.time} onChange={(e) => set({ time: e.target.value as MatchNeed["time"] })}>{(["light", "regular"] as const).map((k) => <option key={k} value={k}>{M.timeList[k]}</option>)}</select></label>
        <button type="submit" className="quiet-button">{M.show}</button>
      </form>
      <div role="status">
        {answer && (
          <div className="plan-answer" data-answer={`${answer.product.id}/${answer.plan.id}`}>
            <h3><a href={`/pricing?product=${answer.product.id}`}>{M.result(answer.product.name, answer.plan.name)}</a></h3>
            <p>{M.reasons[answer.reason]}</p>
            {answer.cheaper?.price && <p>{M.cheaper(answer.cheaper.name, isFree(answer.cheaper) ? M.free : `${moneyText(answer.cheaper.price.month, locale)} ${C.perMonth}`)}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
