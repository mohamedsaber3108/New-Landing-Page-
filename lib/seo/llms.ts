// /llms.txt and /llms-full.txt: a plain list of the Docs pages for AI assistants.
// Built from the same Docs data as the site (lib/docs/generated/docs.json), so it never drifts.
import { allPages, docsTree } from "@/lib/docs/nav";
import { siteUrl } from "@/lib/site";
import type { DocsLocale } from "@/lib/docs/types";

const LOCALES: { id: DocsLocale; heading: string; summary: string }[] = [
  { id: "en", heading: "Documentation (English)", summary: "USAM is an ecosystem of six products (Education, Career, Freelancing, Languages, Communities and Kids) that turns learning into skills, jobs and income." },
  { id: "ar", heading: "الوثائق (العربية)", summary: "يوزام منظومة من ستة منتجات (التعليم والمسار المهني والعمل الحر واللغات والمجتمعات والأطفال) تحوّل التعلّم إلى مهارات ووظائف ودخل." },
];

const url = (slug: string) => `${siteUrl()}/docs/${slug}`;

export function llmsIndex(): string {
  const lines = ["# USAM", "", `> ${LOCALES[0].summary}`, "", `Site: ${siteUrl()}`, `Full text of every page: ${siteUrl()}/llms-full.txt`, ""];
  for (const l of LOCALES) {
    lines.push(`## ${l.heading}`, "");
    for (const p of allPages(docsTree(l.id))) lines.push(`- [${p.title}](${url(p.slug)}): ${p.summary}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function llmsFull(): string {
  const out = ["# USAM", "", `> ${LOCALES[0].summary}`, ""];
  for (const l of LOCALES) {
    out.push(`# ${l.heading}`, "");
    for (const p of allPages(docsTree(l.id))) out.push(`## ${p.title}`, "", `URL: ${url(p.slug)}`, "", p.markdown.trim(), "");
  }
  return out.join("\n");
}

/** RFC 9116: Contact and Expires are required. Expires is one year from now. */
export function securityTxt(now: Date = new Date()): string {
  const expires = new Date(now.getTime());
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  return [
    "Contact: mailto:support@usamif.com",
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en, ar",
    `Canonical: ${siteUrl()}/.well-known/security.txt`,
    `Policy: ${siteUrl()}/docs/developers/report-a-security-issue`,
    "",
  ].join("\n");
}
