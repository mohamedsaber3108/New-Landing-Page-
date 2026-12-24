import { USAMSite } from "@/components/usam-site";
import { offerArabic, requestLocale } from "@/lib/request-locale";
import { loadPublicOverrides } from "@/lib/content/public-overrides";
import { publishedFaqOverride } from "@/lib/content/public-faq";
import { JsonLd } from "@/components/json-ld";
import { organizationLd, websiteLd } from "@/lib/seo/json-ld";

// Rendered per request: <html lang dir> and the text depend on the locale cookie.
export const dynamic = "force-dynamic";

export default async function Home() {
  return (
    <>
      <JsonLd id="ld-organization" data={organizationLd()} />
      <JsonLd id="ld-website" data={websiteLd()} />
      <USAMSite initialLocale={await requestLocale()} offerArabic={await offerArabic()} faq={await publishedFaqOverride()} overrides={await loadPublicOverrides()} />
    </>
  );
}
