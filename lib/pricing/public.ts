// The published plans for one country, ready to show. Null = nothing is public: the page then shows the
// product cards with no price. Never throws, and never falls back to an old or built-in price.
import { getRates } from "./fx";
import { isCountry } from "./regions";
import { publishedCatalogue } from "./store";
import { plansView, type Lang, type PlansView } from "./view";

export async function publicPlans(region: string | null, lang: Lang): Promise<PlansView | null> {
  try {
    const c = await publishedCatalogue();
    if (!c || !c.products.some((p) => p.visible && p.pricesPublic)) return null;
    const view = plansView(c, { region: isCountry(region) ? region : c.settings.defaultRegion, lang, rates: await getRates() });
    return view.products.length ? view : null;
  } catch {
    return null;
  }
}
