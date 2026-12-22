import { securityTxt } from "@/lib/seo/llms";

// RFC 9116. The Expires field is a technical date, one year ahead of each request.
export async function GET() {
  return new Response(securityTxt(), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
