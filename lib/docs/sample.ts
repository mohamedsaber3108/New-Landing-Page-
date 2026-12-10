// D1 sample content: just enough pages to show the shell (sidebar groups, a
// child page with a tree line, breadcrumb, table of contents, suggested
// articles). Every fact comes from the site's own copy in lib/copy/*; anything
// else is a TODO for the owner. D2 moves content to MDX files; D3 adds the full
// section list and starter pages.

import { siteCopy } from "@/lib/copy";
import { SITE_CONTACT } from "@/lib/site-contact";
import type { DocsLocale, DocsPage, DocsSection } from "./types";

const UI = {
  en: {
    gettingStarted: "Getting started",
    help: "Help",
    whatIs: "What is USAM",
    whatIsSummary: "A first look at the USAM ecosystem and where to begin.",
    howItWorks: "How USAM works",
    howItWorksSummary: "From a goal to the right product.",
    contact: "Contact support",
    contactSummary: "How to reach the USAM team.",
    overview: "Overview",
    whereToBegin: "Where to begin",
    steps: "The steps",
    email: "E-mail",
    todo: "TODO: owner to fill.",
  },
  ar: {
    gettingStarted: "البداية",
    help: "المساعدة",
    whatIs: "ما هي يوزام",
    whatIsSummary: "نظرة أولى على منظومة يوزام ومن أين تبدأ.",
    howItWorks: "كيف تعمل يوزام",
    howItWorksSummary: "من الهدف إلى المنتج المناسب.",
    contact: "تواصل مع الدعم",
    contactSummary: "طريقة الوصول إلى فريق يوزام.",
    overview: "نظرة عامة",
    whereToBegin: "من أين تبدأ",
    steps: "الخطوات",
    email: "البريد الإلكتروني",
    todo: "مطلوب من المالك: يُستكمل لاحقًا.",
  },
} as const;

export function sampleSections(locale: DocsLocale): DocsSection[] {
  const t = UI[locale];
  return [
    { id: "getting-started", title: t.gettingStarted, order: 1 },
    { id: "help", title: t.help, order: 2 },
  ];
}

export function samplePages(locale: DocsLocale): DocsPage[] {
  const t = UI[locale];
  const copy = siteCopy[locale];
  const about = copy.routes.about;
  const how = copy.routes["how-it-works"];
  const aboutSections = copy.page.sections.about ?? [];
  const howSections = copy.page.sections["how-it-works"] ?? [];
  return [
    {
      slug: "getting-started/what-is-usam",
      section: "getting-started",
      title: t.whatIs,
      summary: t.whatIsSummary,
      icon: "rocket",
      order: 1,
      blocks: [
        { type: "h2", id: "overview", text: t.overview },
        { type: "p", text: about.intro },
        ...aboutSections.flatMap((s, i) => [
          { type: "h3" as const, id: `overview-${i + 1}`, text: s.title },
          { type: "p" as const, text: s.body },
        ]),
        { type: "h2", id: "where-to-begin", text: t.whereToBegin },
        { type: "p", text: how.intro },
        { type: "todo", text: t.todo },
      ],
    },
    {
      slug: "getting-started/how-usam-works",
      section: "getting-started",
      title: t.howItWorks,
      summary: t.howItWorksSummary,
      icon: "compass",
      order: 2,
      parent: "getting-started/what-is-usam",
      blocks: [
        { type: "h2", id: "steps", text: t.steps },
        ...howSections.flatMap((s, i) => [
          { type: "h3" as const, id: `step-${i + 1}`, text: s.title },
          { type: "p" as const, text: s.body },
        ]),
      ],
    },
    {
      slug: "help/contact-support",
      section: "help",
      title: t.contact,
      summary: t.contactSummary,
      icon: "life-buoy",
      order: 1,
      blocks: [
        { type: "h2", id: "email", text: t.email },
        { type: "p", text: SITE_CONTACT.email },
        { type: "todo", text: t.todo },
      ],
    },
  ];
}
