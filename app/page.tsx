import { USAMSite } from "@/components/usam-site";
import { requestLocale } from "@/lib/request-locale";
import { JsonLd } from "@/components/json-ld";
import { organizationLd, websiteLd } from "@/lib/seo/json-ld";

// Rendered per request: <html lang dir> and the text depend on the locale cookie.
export const dynamic = "force-dynamic";

export default async function Home() {
  return (
    <>
      <JsonLd data={organizationLd()} />
      <JsonLd data={websiteLd()} />
      <USAMSite initialLocale={await requestLocale()} />
    </>
  );
}
