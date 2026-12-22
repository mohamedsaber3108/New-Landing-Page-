import { findPage, docsTree } from "@/lib/docs/nav";

export const dynamic = "force-dynamic";

// GET /docs-md/<slug>?lang=en|ar: one Docs page as plain Markdown (for "Open in ChatGPT / Claude").
export async function GET(request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const lang = new URL(request.url).searchParams.get("lang") === "ar" ? "ar" : "en";
  const page = findPage(docsTree(lang), slug.join("/"));
  if (!page) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(`# ${page.title}\n\n${page.markdown.trim()}\n`, {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
