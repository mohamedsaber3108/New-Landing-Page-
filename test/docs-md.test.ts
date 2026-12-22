import { describe, expect, it } from "vitest";
import { GET } from "@/app/docs-md/[...slug]/route";
import { allPages, docsTree } from "@/lib/docs/nav";
import { DOCS_UI } from "@/lib/docs/ui";

const call = (slug: string[], lang?: string) =>
  GET(new Request(`https://x.test/docs-md/${slug.join("/")}${lang ? `?lang=${lang}` : ""}`), { params: Promise.resolve({ slug }) });

describe("Docs Markdown link", () => {
  it("serves each page as Markdown in the asked language", async () => {
    for (const l of ["en", "ar"] as const) {
      const p = allPages(docsTree(l))[0];
      const res = await call(p.slug.split("/"), l);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toMatch(/text\/markdown/);
      expect(await res.text()).toContain(p.title);
    }
  });

  it("answers 404 for a page that does not exist", async () => {
    expect((await call(["no", "such"])).status).toBe(404);
  });

  it("has menu labels in both languages", () => {
    for (const l of ["en", "ar"] as const) {
      expect(DOCS_UI[l].openChatGpt).toBeTruthy();
      expect(DOCS_UI[l].openClaude).toBeTruthy();
      expect(DOCS_UI[l].viewMarkdown).toBeTruthy();
    }
  });
});
