import { ldString } from "@/lib/seo/json-ld";

/** One JSON-LD block. A data block, not executable: CSP script rules do not apply to it. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(data) }} />;
}
