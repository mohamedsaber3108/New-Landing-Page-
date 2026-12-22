import { llmsFull } from "@/lib/seo/llms";

export async function GET() {
  return new Response(llmsFull(), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
