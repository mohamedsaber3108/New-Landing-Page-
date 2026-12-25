// Server-only: what the pricing page starts with. Null = no public price, so the page keeps its product cards.
// The page works without JavaScript: product, interval and country are also plain query values.
import { cookies } from "next/headers";
import { publicPlans } from "./public";
import { isCountry, REGION_COOKIE } from "./regions";
import type { PlansView } from "./view";

export type PlansStart = { views: { en: PlansView; ar: PlansView }; product: string | null; interval: "month" | "year"; chosen: boolean };

export async function plansStart(q: Record<string, string | string[] | undefined>): Promise<PlansStart | null> {
  const saved = (await cookies()).get(REGION_COOKIE)?.value;
  const region = [q.country, saved].find(isCountry) ?? null;
  const [en, ar] = await Promise.all([publicPlans(region, "en"), publicPlans(region, "ar")]);
  if (!en || !ar) return null;
  return { views: { en, ar }, product: typeof q.product === "string" ? q.product : null, interval: q.interval === "year" ? "year" : "month", chosen: region !== null };
}
