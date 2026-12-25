// "Which plan fits me?" Plain rules over the public plans. No model, and nothing is stored.
// The goal finder uses the same function.
import { BUNDLE, IN_BUNDLE, type PlanView, type ProductView } from "./view";

export type MatchNeed = { product: string; goals: "one" | "same" | "many"; time: "light" | "regular" };
export type MatchReason = "free" | "regular" | "bundle" | "max" | "kids";
export type Match = { product: ProductView; plan: PlanView; reason: MatchReason; cheaper: PlanView | null };

const cost = (x: PlanView) => x.price?.month.amount ?? Infinity;

export function matchPlan(products: ProductView[], need: MatchNeed): Match | null {
  const product = products.find((p) => p.id === need.product);
  if (!product || product.id === BUNDLE) return null;
  const plans = [...product.plans].filter((x) => x.price).sort((a, b) => cost(a) - cost(b));
  if (plans.length === 0) return null;
  const free = plans.find((x) => cost(x) === 0);
  const pro = plans.find((x) => x.id === "pro") ?? plans.find((x) => cost(x) > 0) ?? plans[0];
  const done = (p: ProductView, plan: PlanView, reason: MatchReason): Match => ({
    product: p, plan, reason,
    cheaper: [...p.plans].filter((x) => cost(x) < cost(plan)).sort((a, b) => cost(b) - cost(a))[0] ?? null,
  });
  if (need.goals === "many" && IN_BUNDLE.includes(product.id)) {
    const bundle = products.find((p) => p.id === BUNDLE);
    const all = bundle?.plans.find((x) => x.id === "pro");
    // Only when it really costs less than the plans bought apart.
    if (bundle && all?.price && all.separate && all.price.month.amount < all.separate.month.amount) return done(bundle, all, "bundle");
  }
  if (need.goals === "same") {
    const max = plans.find((x) => x.id === "max");
    if (max) return done(product, max, "max");
  }
  if (need.time === "light" && free) return done(product, free, "free");
  return done(product, pro, IN_BUNDLE.includes(product.id) ? "regular" : "kids");
}
