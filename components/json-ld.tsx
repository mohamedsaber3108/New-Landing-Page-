import Script from "next/script";
import { ldString } from "@/lib/seo/json-ld";

/**
 * One JSON-LD block. It goes through next/script so the page's CSP nonce is put on it,
 * like every other script (e2e/security-headers.spec.mjs). The id must be unique on the page.
 */
export function JsonLd({ id, data }: { id: string; data: Record<string, unknown> }) {
  return <Script id={id} type="application/ld+json" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: ldString(data) }} />;
}
