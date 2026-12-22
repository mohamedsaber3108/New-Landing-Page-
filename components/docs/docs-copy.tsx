"use client";

// "Copy page" split button: the main part copies the page as Markdown, the
// arrow opens a Base UI menu with extra actions.

import { useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Copy, ExternalLink, FileText, Link2 } from "lucide-react";

type Labels = { copyPage: string; copied: string; moreActions: string; copyMarkdown: string; copyLink: string; openChatGpt: string; openClaude: string; viewMarkdown: string };

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function DocsCopyPage({ markdown, labels, slug, locale }: { markdown: string; labels: Labels; slug: string; locale: "en" | "ar" }) {
  // The page's Markdown link, built on click (the origin is only known in the browser).
  const mdUrl = () => `${window.location.origin}/docs-md/${slug}?lang=${locale}`;
  const prompt = () => (locale === "ar" ? `اقرأ هذه الصفحة ثم أجب عن أسئلتي عنها: ${mdUrl()}` : `Read this page, then answer my questions about it: ${mdUrl()}`);
  const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");
  const [done, setDone] = useState(false);
  const copy = async (text: string) => {
    if (await copyText(text)) {
      setDone(true);
      window.setTimeout(() => setDone(false), 1600);
    }
  };
  return (
    <div className="docs-split" role="group" aria-label={labels.copyPage}>
      <button type="button" className="docs-split-main" aria-label={done ? labels.copied : labels.copyPage} onClick={() => void copy(markdown)}>
        {done ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        <span aria-live="polite">{done ? labels.copied : labels.copyPage}</span>
      </button>
      <Menu.Root>
        <Menu.Trigger className="docs-split-more" aria-label={labels.moreActions}>
          <ChevronDown size={15} aria-hidden="true" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className="docs-menu-positioner" sideOffset={6} align="end">
            <Menu.Popup className="docs-menu">
              <Menu.Item className="docs-menu-item" onClick={() => void copy(markdown)}>
                <Copy size={15} aria-hidden="true" />
                {labels.copyMarkdown}
              </Menu.Item>
              <Menu.Item className="docs-menu-item" onClick={() => void copy(window.location.href.split("#")[0])}>
                <Link2 size={15} aria-hidden="true" />
                {labels.copyLink}
              </Menu.Item>
              <Menu.Item className="docs-menu-item" onClick={() => open(mdUrl())}>
                <FileText size={15} aria-hidden="true" />
                {labels.viewMarkdown}
              </Menu.Item>
              <Menu.Item className="docs-menu-item" onClick={() => open(`https://chatgpt.com/?q=${encodeURIComponent(prompt())}`)}>
                <ExternalLink size={15} aria-hidden="true" />
                {labels.openChatGpt}
              </Menu.Item>
              <Menu.Item className="docs-menu-item" onClick={() => open(`https://claude.ai/new?q=${encodeURIComponent(prompt())}`)}>
                <ExternalLink size={15} aria-hidden="true" />
                {labels.openClaude}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}
